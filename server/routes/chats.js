const express = require('express');
const router = express.Router();
const { getDb } = require('../database/db');
const { authenticateToken } = require('../middleware/auth');
const { generateId, getISOTimestamp } = require('../utils/helpers');

router.get('/', authenticateToken, (req, res) => {
  try {
    const db = getDb();
    const chats = db.prepare(`
      SELECT c.id, c.type, c.updatedAt,
        CASE
          WHEN c.type = 'group' THEN g.name
          ELSE (SELECT u.fullName FROM users u
                JOIN chat_participants cp2 ON cp2.userId = u.id
                WHERE cp2.chatId = c.id AND cp2.userId != ?)
        END as name,
        CASE
          WHEN c.type = 'group' THEN g.avatar
          ELSE (SELECT u.avatar FROM users u
                JOIN chat_participants cp2 ON cp2.userId = u.id
                WHERE cp2.chatId = c.id AND cp2.userId != ?)
        END as avatar,
        CASE
          WHEN c.type = 'group' THEN NULL
          ELSE (SELECT u.id FROM users u
                JOIN chat_participants cp2 ON cp2.userId = u.id
                WHERE cp2.chatId = c.id AND cp2.userId != ?)
        END as otherUserId,
        CASE
          WHEN c.type = 'group' THEN NULL
          ELSE (SELECT u.isOnline FROM users u
                JOIN chat_participants cp2 ON cp2.userId = u.id
                WHERE cp2.chatId = c.id AND cp2.userId != ?)
        END as isOnline,
        CASE
          WHEN c.type = 'group' THEN g.id
          ELSE NULL
        END as groupId
      FROM chats c
      JOIN chat_participants cp ON cp.chatId = c.id AND cp.userId = ?
      LEFT JOIN groups_table g ON g.chatId = c.id
      ORDER BY c.updatedAt DESC
    `).all(req.user.id, req.user.id, req.user.id, req.user.id, req.user.id);

    for (const chat of chats) {
      const lastMessage = db.prepare(`
        SELECT m.id, m.senderId, m.type, m.content, m.createdAt, m.isDeleted,
          u.fullName as senderName
        FROM messages m
        JOIN users u ON u.id = m.senderId
        WHERE m.chatId = ? AND m.isDeleted = 0
        ORDER BY m.createdAt DESC LIMIT 1
      `).get(chat.id);
      chat.lastMessage = lastMessage || null;

      const unreadCount = db.prepare(`
        SELECT COUNT(*) as count FROM messages m
        WHERE m.chatId = ? AND m.senderId != ?
        AND m.isDeleted = 0
        AND m.id NOT IN (
          SELECT messageId FROM message_status
          WHERE userId = ? AND status = 'read'
        )
      `).get(chat.id, req.user.id, req.user.id);
      chat.unreadCount = unreadCount?.count || 0;
    }

    res.json({ chats });
  } catch (err) {
    console.error('[Chats] List error:', err);
    res.status(500).json({ error: 'Failed to get chats' });
  }
});

router.post('/', authenticateToken, (req, res) => {
  try {
    const { userId } = req.body;
    if (!userId) {
      return res.status(400).json({ error: 'userId is required' });
    }

    if (userId === req.user.id) {
      return res.status(400).json({ error: 'Cannot create chat with yourself' });
    }

    const db = getDb();

    const targetUser = db.prepare('SELECT id, fullName, username, avatar, isOnline FROM users WHERE id = ?').get(userId);
    if (!targetUser) {
      return res.status(404).json({ error: 'User not found' });
    }

    const blocked = db.prepare('SELECT blockerId FROM blocked_users WHERE (blockerId = ? AND blockedId = ?) OR (blockerId = ? AND blockedId = ?)').get(req.user.id, userId, userId, req.user.id);
    if (blocked) {
      return res.status(403).json({ error: 'Cannot create chat with this user' });
    }

    const existingChat = db.prepare(`
      SELECT c.id FROM chats c
      JOIN chat_participants cp1 ON cp1.chatId = c.id AND cp1.userId = ?
      JOIN chat_participants cp2 ON cp2.chatId = c.id AND cp2.userId = ?
      WHERE c.type = 'direct'
    `).get(req.user.id, userId);

    if (existingChat) {
      return res.json({ chatId: existingChat.id, existing: true });
    }

    const chatId = generateId();
    const now = getISOTimestamp();

    const createChat = db.transaction(() => {
      db.prepare('INSERT INTO chats (id, type, createdAt, updatedAt) VALUES (?, ?, ?, ?)').run(chatId, 'direct', now, now);
      db.prepare('INSERT INTO chat_participants (chatId, userId, role, joinedAt) VALUES (?, ?, ?, ?)').run(chatId, req.user.id, 'member', now);
      db.prepare('INSERT INTO chat_participants (chatId, userId, role, joinedAt) VALUES (?, ?, ?, ?)').run(chatId, userId, 'member', now);
    });
    createChat();

    res.status(201).json({
      chatId,
      existing: false,
      chat: {
        id: chatId,
        type: 'direct',
        name: targetUser.fullName,
        avatar: targetUser.avatar,
        otherUserId: targetUser.id,
        isOnline: targetUser.isOnline,
        updatedAt: now,
        lastMessage: null,
        unreadCount: 0
      }
    });
  } catch (err) {
    console.error('[Chats] Create error:', err);
    res.status(500).json({ error: 'Failed to create chat' });
  }
});

router.get('/:id/messages', authenticateToken, (req, res) => {
  try {
    const { id } = req.params;
    const { before, limit = 50 } = req.query;
    const db = getDb();

    const participant = db.prepare('SELECT userId FROM chat_participants WHERE chatId = ? AND userId = ?').get(id, req.user.id);
    if (!participant) {
      return res.status(403).json({ error: 'Not a participant of this chat' });
    }

    let query = `
      SELECT m.id, m.chatId, m.senderId, m.type, m.content, m.mediaUrl, m.mediaName, m.mediaSize,
        m.replyToId, m.forwardedFromId, m.isEdited, m.isDeleted, m.isPinned, m.createdAt,
        u.fullName as senderName, u.avatar as senderAvatar, u.username as senderUsername
      FROM messages m
      JOIN users u ON u.id = m.senderId
      WHERE m.chatId = ?
    `;
    const params = [id];

    if (before) {
      query += ' AND m.createdAt < ?';
      params.push(before);
    }

    query += ' ORDER BY m.createdAt DESC LIMIT ?';
    params.push(parseInt(limit));

    const messages = db.prepare(query).all(...params);

    for (const msg of messages) {
      if (msg.replyToId) {
        const replyTo = db.prepare(`
          SELECT m.id, m.content, m.type, m.mediaUrl, u.fullName as senderName
          FROM messages m JOIN users u ON u.id = m.senderId
          WHERE m.id = ?
        `).get(msg.replyToId);
        msg.replyTo = replyTo || null;
      }

      const reactions = db.prepare(`
        SELECT mr.emoji, mr.userId, u.fullName as userName
        FROM message_reactions mr
        JOIN users u ON u.id = mr.userId
        WHERE mr.messageId = ?
      `).all(msg.id);
      msg.reactions = reactions;

      const statuses = db.prepare(`
        SELECT userId, status FROM message_status WHERE messageId = ?
      `).all(msg.id);
      msg.statuses = statuses;

      const starred = db.prepare('SELECT messageId FROM starred_messages WHERE messageId = ? AND userId = ?').get(msg.id, req.user.id);
      msg.isStarred = !!starred;
    }

    db.prepare(`
      UPDATE message_status SET status = 'read', updatedAt = ?
      WHERE messageId IN (SELECT id FROM messages WHERE chatId = ? AND senderId != ?)
      AND userId = ? AND status != 'read'
    `).run(getISOTimestamp(), id, req.user.id, req.user.id);

    res.json({ messages: messages.reverse() });
  } catch (err) {
    console.error('[Chats] Get messages error:', err);
    res.status(500).json({ error: 'Failed to get messages' });
  }
});

router.post('/:id/messages', authenticateToken, (req, res) => {
  try {
    const { id } = req.params;
    const { type = 'text', content = '', mediaUrl, mediaName, mediaSize, replyToId } = req.body;
    const db = getDb();

    const participant = db.prepare('SELECT userId FROM chat_participants WHERE chatId = ? AND userId = ?').get(id, req.user.id);
    if (!participant) {
      return res.status(403).json({ error: 'Not a participant of this chat' });
    }

    if (type === 'text' && (!content || content.trim() === '')) {
      return res.status(400).json({ error: 'Message content is required' });
    }

    const messageId = generateId();
    const now = getISOTimestamp();

    db.prepare(`
      INSERT INTO messages (id, chatId, senderId, type, content, mediaUrl, mediaName, mediaSize, replyToId, createdAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(messageId, id, req.user.id, type, content, mediaUrl || null, mediaName || null, mediaSize || null, replyToId || null, now);

    db.prepare('UPDATE chats SET updatedAt = ? WHERE id = ?').run(now, id);

    const participants = db.prepare('SELECT userId FROM chat_participants WHERE chatId = ? AND userId != ?').all(id, req.user.id);
    for (const p of participants) {
      db.prepare(`
        INSERT INTO message_status (messageId, userId, status, updatedAt)
        VALUES (?, ?, 'sent', ?)
      `).run(messageId, p.userId, now);
    }

    const message = db.prepare(`
      SELECT m.*, u.fullName as senderName, u.avatar as senderAvatar, u.username as senderUsername
      FROM messages m JOIN users u ON u.id = m.senderId
      WHERE m.id = ?
    `).get(messageId);

    if (message.replyToId) {
      const replyTo = db.prepare(`
        SELECT m.id, m.content, m.type, m.mediaUrl, u.fullName as senderName
        FROM messages m JOIN users u ON u.id = m.senderId
        WHERE m.id = ?
      `).get(message.replyToId);
      message.replyTo = replyTo || null;
    }

    message.reactions = [];
    message.statuses = participants.map(p => ({ userId: p.userId, status: 'sent' }));
    message.isStarred = false;

    res.status(201).json({ message });
  } catch (err) {
    console.error('[Chats] Send message error:', err);
    res.status(500).json({ error: 'Failed to send message' });
  }
});

router.put('/messages/:id', authenticateToken, (req, res) => {
  try {
    const { id } = req.params;
    const { content } = req.body;
    const db = getDb();

    const message = db.prepare('SELECT * FROM messages WHERE id = ? AND senderId = ?').get(id, req.user.id);
    if (!message) {
      return res.status(404).json({ error: 'Message not found or not authorized' });
    }

    db.prepare('UPDATE messages SET content = ?, isEdited = 1 WHERE id = ?').run(content, id);
    const updated = db.prepare('SELECT * FROM messages WHERE id = ?').get(id);
    res.json({ message: updated });
  } catch (err) {
    console.error('[Chats] Edit message error:', err);
    res.status(500).json({ error: 'Failed to edit message' });
  }
});

router.delete('/messages/:id', authenticateToken, (req, res) => {
  try {
    const { id } = req.params;
    const db = getDb();

    const message = db.prepare('SELECT * FROM messages WHERE id = ? AND senderId = ?').get(id, req.user.id);
    if (!message) {
      return res.status(404).json({ error: 'Message not found or not authorized' });
    }

    db.prepare('UPDATE messages SET isDeleted = 1, content = "", mediaUrl = NULL WHERE id = ?').run(id);
    res.json({ message: 'Message deleted' });
  } catch (err) {
    console.error('[Chats] Delete message error:', err);
    res.status(500).json({ error: 'Failed to delete message' });
  }
});

router.post('/messages/:id/react', authenticateToken, (req, res) => {
  try {
    const { id } = req.params;
    const { emoji } = req.body;
    if (!emoji) return res.status(400).json({ error: 'Emoji is required' });

    const db = getDb();
    const existing = db.prepare('SELECT messageId FROM message_reactions WHERE messageId = ? AND userId = ?').get(id, req.user.id);

    if (existing) {
      db.prepare('UPDATE message_reactions SET emoji = ? WHERE messageId = ? AND userId = ?').run(emoji, id, req.user.id);
    } else {
      db.prepare('INSERT INTO message_reactions (messageId, userId, emoji) VALUES (?, ?, ?)').run(id, req.user.id, emoji);
    }

    const reactions = db.prepare(`
      SELECT mr.emoji, mr.userId, u.fullName as userName
      FROM message_reactions mr JOIN users u ON u.id = mr.userId
      WHERE mr.messageId = ?
    `).all(id);

    res.json({ reactions });
  } catch (err) {
    console.error('[Chats] React error:', err);
    res.status(500).json({ error: 'Failed to react' });
  }
});

router.delete('/messages/:id/react', authenticateToken, (req, res) => {
  try {
    const db = getDb();
    db.prepare('DELETE FROM message_reactions WHERE messageId = ? AND userId = ?').run(req.params.id, req.user.id);
    res.json({ message: 'Reaction removed' });
  } catch (err) {
    console.error('[Chats] Remove reaction error:', err);
    res.status(500).json({ error: 'Failed to remove reaction' });
  }
});

router.put('/messages/:id/pin', authenticateToken, (req, res) => {
  try {
    const { id } = req.params;
    const db = getDb();
    const message = db.prepare('SELECT isPinned FROM messages WHERE id = ?').get(id);
    if (!message) return res.status(404).json({ error: 'Message not found' });

    const newPinned = message.isPinned ? 0 : 1;
    db.prepare('UPDATE messages SET isPinned = ? WHERE id = ?').run(newPinned, id);
    res.json({ isPinned: !!newPinned });
  } catch (err) {
    console.error('[Chats] Pin error:', err);
    res.status(500).json({ error: 'Failed to pin message' });
  }
});

router.put('/messages/:id/star', authenticateToken, (req, res) => {
  try {
    const { id } = req.params;
    const db = getDb();

    const existing = db.prepare('SELECT messageId FROM starred_messages WHERE messageId = ? AND userId = ?').get(id, req.user.id);

    if (existing) {
      db.prepare('DELETE FROM starred_messages WHERE messageId = ? AND userId = ?').run(id, req.user.id);
      res.json({ isStarred: false });
    } else {
      db.prepare('INSERT INTO starred_messages (messageId, userId) VALUES (?, ?)').run(id, req.user.id);
      res.json({ isStarred: true });
    }
  } catch (err) {
    console.error('[Chats] Star error:', err);
    res.status(500).json({ error: 'Failed to star message' });
  }
});

router.post('/messages/:id/forward', authenticateToken, (req, res) => {
  try {
    const { id } = req.params;
    const { chatIds } = req.body;
    if (!chatIds || !Array.isArray(chatIds) || chatIds.length === 0) {
      return res.status(400).json({ error: 'chatIds array is required' });
    }

    const db = getDb();
    const originalMessage = db.prepare('SELECT * FROM messages WHERE id = ?').get(id);
    if (!originalMessage) return res.status(404).json({ error: 'Message not found' });

    const now = getISOTimestamp();
    const forwardedMessages = [];

    for (const chatId of chatIds) {
      const participant = db.prepare('SELECT userId FROM chat_participants WHERE chatId = ? AND userId = ?').get(chatId, req.user.id);
      if (!participant) continue;

      const newMessageId = generateId();
      db.prepare(`
        INSERT INTO messages (id, chatId, senderId, type, content, mediaUrl, mediaName, mediaSize, forwardedFromId, createdAt)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(newMessageId, chatId, req.user.id, originalMessage.type, originalMessage.content, originalMessage.mediaUrl, originalMessage.mediaName, originalMessage.mediaSize, originalMessage.id, now);

      db.prepare('UPDATE chats SET updatedAt = ? WHERE id = ?').run(now, chatId);
      forwardedMessages.push({ messageId: newMessageId, chatId });
    }

    res.json({ forwarded: forwardedMessages });
  } catch (err) {
    console.error('[Chats] Forward error:', err);
    res.status(500).json({ error: 'Failed to forward message' });
  }
});

router.get('/:id/search', authenticateToken, (req, res) => {
  try {
    const { q } = req.query;
    if (!q) return res.json({ messages: [] });

    const db = getDb();
    const messages = db.prepare(`
      SELECT m.id, m.chatId, m.senderId, m.type, m.content, m.createdAt,
        u.fullName as senderName
      FROM messages m
      JOIN users u ON u.id = m.senderId
      WHERE m.chatId = ? AND m.isDeleted = 0
      AND LOWER(m.content) LIKE LOWER(?)
      ORDER BY m.createdAt DESC LIMIT 20
    `).all(req.params.id, `%${q}%`);

    res.json({ messages });
  } catch (err) {
    console.error('[Chats] Search messages error:', err);
    res.status(500).json({ error: 'Failed to search messages' });
  }
});

router.get('/:id/participants', authenticateToken, (req, res) => {
  try {
    const db = getDb();
    const participants = db.prepare(`
      SELECT u.id, u.fullName, u.username, u.avatar, u.isOnline, u.lastSeen, cp.role
      FROM chat_participants cp
      JOIN users u ON u.id = cp.userId
      WHERE cp.chatId = ?
    `).all(req.params.id);
    res.json({ participants });
  } catch (err) {
    console.error('[Chats] Get participants error:', err);
    res.status(500).json({ error: 'Failed to get participants' });
  }
});

module.exports = router;
