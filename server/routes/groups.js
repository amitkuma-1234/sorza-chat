const express = require('express');
const router = express.Router();
const { getDb } = require('../database/db');
const { authenticateToken } = require('../middleware/auth');
const { generateId, getISOTimestamp } = require('../utils/helpers');

router.post('/', authenticateToken, (req, res) => {
  try {
    const { name, description, memberIds = [] } = req.body;
    if (!name || name.trim() === '') {
      return res.status(400).json({ error: 'Group name is required' });
    }

    const db = getDb();
    const chatId = generateId();
    const groupId = generateId();
    const now = getISOTimestamp();

    const createGroup = db.transaction(() => {
      db.prepare('INSERT INTO chats (id, type, createdAt, updatedAt) VALUES (?, ?, ?, ?)').run(chatId, 'group', now, now);
      db.prepare('INSERT INTO groups_table (id, chatId, name, description, createdBy, createdAt) VALUES (?, ?, ?, ?, ?, ?)').run(groupId, chatId, name.trim(), description || '', req.user.id, now);
      db.prepare('INSERT INTO chat_participants (chatId, userId, role, joinedAt) VALUES (?, ?, ?, ?)').run(chatId, req.user.id, 'admin', now);
      db.prepare('INSERT INTO group_members (groupId, userId, role, addedBy, joinedAt) VALUES (?, ?, ?, ?, ?)').run(groupId, req.user.id, 'admin', null, now);

      for (const memberId of memberIds) {
        if (memberId === req.user.id) continue;
        const userExists = db.prepare('SELECT id FROM users WHERE id = ?').get(memberId);
        if (userExists) {
          db.prepare('INSERT INTO chat_participants (chatId, userId, role, joinedAt) VALUES (?, ?, ?, ?)').run(chatId, memberId, 'member', now);
          db.prepare('INSERT INTO group_members (groupId, userId, role, addedBy, joinedAt) VALUES (?, ?, ?, ?, ?)').run(groupId, memberId, 'member', req.user.id, now);
        }
      }

      const systemMsgId = generateId();
      db.prepare(`INSERT INTO messages (id, chatId, senderId, type, content, createdAt) VALUES (?, ?, ?, 'system', ?, ?)`).run(systemMsgId, chatId, req.user.id, `${req.user.fullName} created the group "${name.trim()}"`, now);
    });
    createGroup();

    const members = db.prepare(`
      SELECT u.id, u.fullName, u.username, u.avatar, u.isOnline, gm.role
      FROM group_members gm JOIN users u ON u.id = gm.userId
      WHERE gm.groupId = ?
    `).all(groupId);

    res.status(201).json({
      group: { id: groupId, chatId, name: name.trim(), description: description || '', avatar: null, createdBy: req.user.id, createdAt: now },
      chat: { id: chatId, type: 'group', name: name.trim(), avatar: null, groupId, updatedAt: now, lastMessage: null, unreadCount: 0 },
      members
    });
  } catch (err) {
    console.error('[Groups] Create error:', err);
    res.status(500).json({ error: 'Failed to create group' });
  }
});

router.get('/:id', authenticateToken, (req, res) => {
  try {
    const db = getDb();
    const group = db.prepare('SELECT * FROM groups_table WHERE id = ?').get(req.params.id);
    if (!group) return res.status(404).json({ error: 'Group not found' });

    const members = db.prepare(`
      SELECT u.id, u.fullName, u.username, u.avatar, u.isOnline, u.lastSeen, gm.role, gm.joinedAt
      FROM group_members gm JOIN users u ON u.id = gm.userId
      WHERE gm.groupId = ?
    `).all(req.params.id);

    const polls = db.prepare(`
      SELECT p.*, u.fullName as creatorName FROM polls p
      JOIN users u ON u.id = p.createdBy
      WHERE p.chatId = ?
      ORDER BY p.createdAt DESC
    `).all(group.chatId);

    for (const poll of polls) {
      poll.options = db.prepare('SELECT * FROM poll_options WHERE pollId = ?').all(poll.id);
      for (const opt of poll.options) {
        opt.votes = db.prepare(`
          SELECT pv.userId, u.fullName FROM poll_votes pv
          JOIN users u ON u.id = pv.userId WHERE pv.optionId = ?
        `).all(opt.id);
        opt.voteCount = opt.votes.length;
      }
    }

    res.json({ group, members, polls });
  } catch (err) {
    console.error('[Groups] Get error:', err);
    res.status(500).json({ error: 'Failed to get group' });
  }
});

router.put('/:id', authenticateToken, (req, res) => {
  try {
    const db = getDb();
    const group = db.prepare('SELECT * FROM groups_table WHERE id = ?').get(req.params.id);
    if (!group) return res.status(404).json({ error: 'Group not found' });

    const member = db.prepare('SELECT role FROM group_members WHERE groupId = ? AND userId = ?').get(req.params.id, req.user.id);
    if (!member || member.role !== 'admin') {
      return res.status(403).json({ error: 'Only admins can edit the group' });
    }

    const { name, description, avatar } = req.body;
    const updates = [];
    const values = [];
    if (name !== undefined) { updates.push('name = ?'); values.push(name.trim()); }
    if (description !== undefined) { updates.push('description = ?'); values.push(description); }
    if (avatar !== undefined) { updates.push('avatar = ?'); values.push(avatar); }

    if (updates.length > 0) {
      values.push(req.params.id);
      db.prepare(`UPDATE groups_table SET ${updates.join(', ')} WHERE id = ?`).run(...values);
    }

    const updated = db.prepare('SELECT * FROM groups_table WHERE id = ?').get(req.params.id);
    res.json({ group: updated });
  } catch (err) {
    console.error('[Groups] Update error:', err);
    res.status(500).json({ error: 'Failed to update group' });
  }
});

router.delete('/:id', authenticateToken, (req, res) => {
  try {
    const db = getDb();
    const group = db.prepare('SELECT * FROM groups_table WHERE id = ?').get(req.params.id);
    if (!group) return res.status(404).json({ error: 'Group not found' });

    if (group.createdBy !== req.user.id) {
      return res.status(403).json({ error: 'Only the creator can delete the group' });
    }

    db.transaction(() => {
      db.prepare('DELETE FROM group_members WHERE groupId = ?').run(req.params.id);
      db.prepare('DELETE FROM groups_table WHERE id = ?').run(req.params.id);
      db.prepare('DELETE FROM messages WHERE chatId = ?').run(group.chatId);
      db.prepare('DELETE FROM chat_participants WHERE chatId = ?').run(group.chatId);
      db.prepare('DELETE FROM chats WHERE id = ?').run(group.chatId);
    })();

    res.json({ message: 'Group deleted' });
  } catch (err) {
    console.error('[Groups] Delete error:', err);
    res.status(500).json({ error: 'Failed to delete group' });
  }
});

router.post('/:id/members', authenticateToken, (req, res) => {
  try {
    const { userIds } = req.body;
    if (!userIds || !Array.isArray(userIds) || userIds.length === 0) {
      return res.status(400).json({ error: 'userIds array is required' });
    }

    const db = getDb();
    const group = db.prepare('SELECT * FROM groups_table WHERE id = ?').get(req.params.id);
    if (!group) return res.status(404).json({ error: 'Group not found' });

    const member = db.prepare('SELECT role FROM group_members WHERE groupId = ? AND userId = ?').get(req.params.id, req.user.id);
    if (!member || member.role !== 'admin') {
      return res.status(403).json({ error: 'Only admins can add members' });
    }

    const now = getISOTimestamp();
    const added = [];

    for (const userId of userIds) {
      const userExists = db.prepare('SELECT id, fullName FROM users WHERE id = ?').get(userId);
      if (!userExists) continue;
      const alreadyMember = db.prepare('SELECT userId FROM group_members WHERE groupId = ? AND userId = ?').get(req.params.id, userId);
      if (alreadyMember) continue;

      db.prepare('INSERT INTO chat_participants (chatId, userId, role, joinedAt) VALUES (?, ?, ?, ?)').run(group.chatId, userId, 'member', now);
      db.prepare('INSERT INTO group_members (groupId, userId, role, addedBy, joinedAt) VALUES (?, ?, ?, ?, ?)').run(req.params.id, userId, 'member', req.user.id, now);

      const sysMsgId = generateId();
      db.prepare(`INSERT INTO messages (id, chatId, senderId, type, content, createdAt) VALUES (?, ?, ?, 'system', ?, ?)`).run(sysMsgId, group.chatId, req.user.id, `${req.user.fullName} added ${userExists.fullName}`, now);
      added.push(userId);
    }

    res.json({ added });
  } catch (err) {
    console.error('[Groups] Add members error:', err);
    res.status(500).json({ error: 'Failed to add members' });
  }
});

router.delete('/:id/members/:userId', authenticateToken, (req, res) => {
  try {
    const db = getDb();
    const group = db.prepare('SELECT * FROM groups_table WHERE id = ?').get(req.params.id);
    if (!group) return res.status(404).json({ error: 'Group not found' });

    const isRemovingSelf = req.params.userId === req.user.id;
    if (!isRemovingSelf) {
      const member = db.prepare('SELECT role FROM group_members WHERE groupId = ? AND userId = ?').get(req.params.id, req.user.id);
      if (!member || member.role !== 'admin') {
        return res.status(403).json({ error: 'Only admins can remove members' });
      }
    }

    const now = getISOTimestamp();
    db.prepare('DELETE FROM group_members WHERE groupId = ? AND userId = ?').run(req.params.id, req.params.userId);
    db.prepare('DELETE FROM chat_participants WHERE chatId = ? AND userId = ?').run(group.chatId, req.params.userId);

    const removedUser = db.prepare('SELECT fullName FROM users WHERE id = ?').get(req.params.userId);
    const sysMsgId = generateId();
    const content = isRemovingSelf
      ? `${removedUser?.fullName || 'User'} left the group`
      : `${req.user.fullName} removed ${removedUser?.fullName || 'a member'}`;
    db.prepare(`INSERT INTO messages (id, chatId, senderId, type, content, createdAt) VALUES (?, ?, ?, 'system', ?, ?)`).run(sysMsgId, group.chatId, req.user.id, content, now);

    res.json({ message: 'Member removed' });
  } catch (err) {
    console.error('[Groups] Remove member error:', err);
    res.status(500).json({ error: 'Failed to remove member' });
  }
});

router.put('/:id/members/:userId/role', authenticateToken, (req, res) => {
  try {
    const { role } = req.body;
    if (!role || !['admin', 'member'].includes(role)) {
      return res.status(400).json({ error: 'Valid role is required (admin or member)' });
    }

    const db = getDb();
    const callerMember = db.prepare('SELECT role FROM group_members WHERE groupId = ? AND userId = ?').get(req.params.id, req.user.id);
    if (!callerMember || callerMember.role !== 'admin') {
      return res.status(403).json({ error: 'Only admins can change roles' });
    }

    db.prepare('UPDATE group_members SET role = ? WHERE groupId = ? AND userId = ?').run(role, req.params.id, req.params.userId);
    db.prepare('UPDATE chat_participants SET role = ? WHERE chatId = (SELECT chatId FROM groups_table WHERE id = ?) AND userId = ?').run(role, req.params.id, req.params.userId);

    res.json({ message: 'Role updated' });
  } catch (err) {
    console.error('[Groups] Change role error:', err);
    res.status(500).json({ error: 'Failed to change role' });
  }
});

router.post('/:id/polls', authenticateToken, (req, res) => {
  try {
    const { question, options, allowMultiple = false, expiresAt } = req.body;
    if (!question || !options || !Array.isArray(options) || options.length < 2) {
      return res.status(400).json({ error: 'Question and at least 2 options are required' });
    }

    const db = getDb();
    const group = db.prepare('SELECT * FROM groups_table WHERE id = ?').get(req.params.id);
    if (!group) return res.status(404).json({ error: 'Group not found' });

    const pollId = generateId();
    const now = getISOTimestamp();

    db.transaction(() => {
      db.prepare('INSERT INTO polls (id, chatId, question, createdBy, allowMultiple, expiresAt, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)').run(pollId, group.chatId, question, req.user.id, allowMultiple ? 1 : 0, expiresAt || null, now);

      for (const optText of options) {
        const optId = generateId();
        db.prepare('INSERT INTO poll_options (id, pollId, text) VALUES (?, ?, ?)').run(optId, pollId, optText);
      }

      const msgId = generateId();
      db.prepare(`INSERT INTO messages (id, chatId, senderId, type, content, createdAt) VALUES (?, ?, ?, 'system', ?, ?)`).run(msgId, group.chatId, req.user.id, `📊 ${req.user.fullName} created a poll: "${question}"`, now);
    })();

    const poll = db.prepare('SELECT * FROM polls WHERE id = ?').get(pollId);
    poll.options = db.prepare('SELECT * FROM poll_options WHERE pollId = ?').all(pollId);
    for (const opt of poll.options) { opt.votes = []; opt.voteCount = 0; }

    res.status(201).json({ poll });
  } catch (err) {
    console.error('[Groups] Create poll error:', err);
    res.status(500).json({ error: 'Failed to create poll' });
  }
});

router.post('/polls/:id/vote', authenticateToken, (req, res) => {
  try {
    const { optionId } = req.body;
    if (!optionId) return res.status(400).json({ error: 'optionId is required' });

    const db = getDb();
    const option = db.prepare('SELECT * FROM poll_options WHERE id = ?').get(optionId);
    if (!option) return res.status(404).json({ error: 'Option not found' });

    const poll = db.prepare('SELECT * FROM polls WHERE id = ?').get(option.pollId);
    if (!poll.allowMultiple) {
      const existingVote = db.prepare(`
        SELECT pv.optionId FROM poll_votes pv
        JOIN poll_options po ON po.id = pv.optionId
        WHERE po.pollId = ? AND pv.userId = ?
      `).get(poll.id, req.user.id);
      if (existingVote) {
        db.prepare('DELETE FROM poll_votes WHERE optionId = ? AND userId = ?').run(existingVote.optionId, req.user.id);
      }
    }

    const alreadyVoted = db.prepare('SELECT optionId FROM poll_votes WHERE optionId = ? AND userId = ?').get(optionId, req.user.id);
    if (alreadyVoted) {
      db.prepare('DELETE FROM poll_votes WHERE optionId = ? AND userId = ?').run(optionId, req.user.id);
    } else {
      db.prepare('INSERT INTO poll_votes (optionId, userId) VALUES (?, ?)').run(optionId, req.user.id);
    }

    const options = db.prepare('SELECT * FROM poll_options WHERE pollId = ?').all(poll.id);
    for (const opt of options) {
      opt.votes = db.prepare('SELECT pv.userId, u.fullName FROM poll_votes pv JOIN users u ON u.id = pv.userId WHERE pv.optionId = ?').all(opt.id);
      opt.voteCount = opt.votes.length;
    }

    res.json({ poll: { ...poll, options } });
  } catch (err) {
    console.error('[Groups] Vote error:', err);
    res.status(500).json({ error: 'Failed to vote' });
  }
});

module.exports = router;
