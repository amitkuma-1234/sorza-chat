const { getDb } = require('../database/db');
const { generateId, getISOTimestamp } = require('../utils/helpers');

function setupChatHandlers(io, socket, onlineUsers) {
  socket.on('message:send', (data) => {
    try {
      const { chatId, type = 'text', content = '', mediaUrl, mediaName, mediaSize, replyToId } = data;
      const db = getDb();
      const messageId = generateId();
      const now = getISOTimestamp();

      db.prepare(`
        INSERT INTO messages (id, chatId, senderId, type, content, mediaUrl, mediaName, mediaSize, replyToId, createdAt)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(messageId, chatId, socket.user.id, type, content, mediaUrl || null, mediaName || null, mediaSize || null, replyToId || null, now);

      db.prepare('UPDATE chats SET updatedAt = ? WHERE id = ?').run(now, chatId);

      const participants = db.prepare('SELECT userId FROM chat_participants WHERE chatId = ? AND userId != ?').all(chatId, socket.user.id);
      for (const p of participants) {
        db.prepare('INSERT INTO message_status (messageId, userId, status, updatedAt) VALUES (?, ?, ?, ?)').run(messageId, p.userId, 'sent', now);
      }

      const message = {
        id: messageId, chatId, senderId: socket.user.id, type, content,
        mediaUrl: mediaUrl || null, mediaName: mediaName || null, mediaSize: mediaSize || null,
        replyToId: replyToId || null, forwardedFromId: null,
        isEdited: 0, isDeleted: 0, isPinned: 0, createdAt: now,
        senderName: socket.user.fullName, senderAvatar: socket.user.avatar,
        senderUsername: socket.user.username || '',
        reactions: [], statuses: participants.map(p => ({ userId: p.userId, status: 'sent' })),
        isStarred: false
      };

      if (replyToId) {
        const replyTo = db.prepare(`
          SELECT m.id, m.content, m.type, m.mediaUrl, u.fullName as senderName
          FROM messages m JOIN users u ON u.id = m.senderId WHERE m.id = ?
        `).get(replyToId);
        message.replyTo = replyTo || null;
      }

      io.to(`chat:${chatId}`).emit('message:new', message);

      for (const p of participants) {
        if (onlineUsers.has(p.userId)) {
          io.to(`user:${p.userId}`).emit('message:delivered', { messageId, chatId, userId: p.userId });
          db.prepare("UPDATE message_status SET status = 'delivered', updatedAt = ? WHERE messageId = ? AND userId = ?").run(now, messageId, p.userId);
        }
      }
    } catch (err) {
      console.error('[Socket Chat] Send error:', err);
      socket.emit('error', { message: 'Failed to send message' });
    }
  });

  socket.on('message:edit', (data) => {
    try {
      const { messageId, content } = data;
      const db = getDb();
      const msg = db.prepare('SELECT * FROM messages WHERE id = ? AND senderId = ?').get(messageId, socket.user.id);
      if (!msg) return;

      db.prepare('UPDATE messages SET content = ?, isEdited = 1 WHERE id = ?').run(content, messageId);
      io.to(`chat:${msg.chatId}`).emit('message:edited', { messageId, content, chatId: msg.chatId });
    } catch (err) {
      console.error('[Socket Chat] Edit error:', err);
    }
  });

  socket.on('message:delete', (data) => {
    try {
      const { messageId } = data;
      const db = getDb();
      const msg = db.prepare('SELECT * FROM messages WHERE id = ? AND senderId = ?').get(messageId, socket.user.id);
      if (!msg) return;

      db.prepare('UPDATE messages SET isDeleted = 1, content = "", mediaUrl = NULL WHERE id = ?').run(messageId);
      io.to(`chat:${msg.chatId}`).emit('message:deleted', { messageId, chatId: msg.chatId });
    } catch (err) {
      console.error('[Socket Chat] Delete error:', err);
    }
  });

  socket.on('message:react', (data) => {
    try {
      const { messageId, emoji } = data;
      const db = getDb();
      const msg = db.prepare('SELECT chatId FROM messages WHERE id = ?').get(messageId);
      if (!msg) return;

      const existing = db.prepare('SELECT messageId FROM message_reactions WHERE messageId = ? AND userId = ?').get(messageId, socket.user.id);
      if (existing) {
        if (emoji) {
          db.prepare('UPDATE message_reactions SET emoji = ? WHERE messageId = ? AND userId = ?').run(emoji, messageId, socket.user.id);
        } else {
          db.prepare('DELETE FROM message_reactions WHERE messageId = ? AND userId = ?').run(messageId, socket.user.id);
        }
      } else if (emoji) {
        db.prepare('INSERT INTO message_reactions (messageId, userId, emoji) VALUES (?, ?, ?)').run(messageId, socket.user.id, emoji);
      }

      const reactions = db.prepare(`
        SELECT mr.emoji, mr.userId, u.fullName as userName
        FROM message_reactions mr JOIN users u ON u.id = mr.userId
        WHERE mr.messageId = ?
      `).all(messageId);

      io.to(`chat:${msg.chatId}`).emit('message:reacted', { messageId, chatId: msg.chatId, reactions });
    } catch (err) {
      console.error('[Socket Chat] React error:', err);
    }
  });

  socket.on('message:read', (data) => {
    try {
      const { chatId } = data;
      const db = getDb();
      const now = getISOTimestamp();

      const updated = db.prepare(`
        UPDATE message_status SET status = 'read', updatedAt = ?
        WHERE userId = ? AND status != 'read'
        AND messageId IN (SELECT id FROM messages WHERE chatId = ? AND senderId != ?)
      `).run(now, socket.user.id, chatId, socket.user.id);

      if (updated.changes > 0) {
        io.to(`chat:${chatId}`).emit('messages:read', { chatId, userId: socket.user.id });
      }
    } catch (err) {
      console.error('[Socket Chat] Read error:', err);
    }
  });

  socket.on('chat:join', (data) => {
    const { chatId } = data;
    socket.join(`chat:${chatId}`);
  });
}

module.exports = { setupChatHandlers };
