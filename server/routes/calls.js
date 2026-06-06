const express = require('express');
const router = express.Router();
const { getDb } = require('../database/db');
const { authenticateToken } = require('../middleware/auth');
const { generateId, getISOTimestamp } = require('../utils/helpers');

router.get('/', authenticateToken, (req, res) => {
  try {
    const db = getDb();
    const calls = db.prepare(`
      SELECT c.*,
        caller.fullName as callerName, caller.avatar as callerAvatar,
        GROUP_CONCAT(u.fullName) as participantNames
      FROM calls c
      JOIN users caller ON caller.id = c.callerId
      LEFT JOIN call_participants cp ON cp.callId = c.id
      LEFT JOIN users u ON u.id = cp.userId
      WHERE c.callerId = ? OR cp.userId = ?
      GROUP BY c.id
      ORDER BY c.startedAt DESC LIMIT 50
    `).all(req.user.id, req.user.id);

    res.json({ calls });
  } catch (err) {
    console.error('[Calls] List error:', err);
    res.status(500).json({ error: 'Failed to get calls' });
  }
});

router.post('/', authenticateToken, (req, res) => {
  try {
    const { type, participantIds, chatId, isGroup = false } = req.body;
    if (!type || !['voice', 'video'].includes(type)) return res.status(400).json({ error: 'Valid call type required' });
    if (!participantIds || participantIds.length === 0) return res.status(400).json({ error: 'Participants required' });

    const db = getDb();
    const callId = generateId();
    const now = getISOTimestamp();

    db.transaction(() => {
      db.prepare('INSERT INTO calls (id, callerId, type, isGroup, chatId, startedAt, status) VALUES (?, ?, ?, ?, ?, ?, ?)').run(callId, req.user.id, type, isGroup ? 1 : 0, chatId || null, now, 'initiated');
      for (const pId of participantIds) {
        db.prepare('INSERT INTO call_participants (callId, userId) VALUES (?, ?)').run(callId, pId);
      }
    })();

    res.status(201).json({ callId, type, isGroup });
  } catch (err) {
    console.error('[Calls] Create error:', err);
    res.status(500).json({ error: 'Failed to create call' });
  }
});

router.put('/:id', authenticateToken, (req, res) => {
  try {
    const { status, endedAt } = req.body;
    const db = getDb();
    const updates = []; const values = [];
    if (status) { updates.push('status = ?'); values.push(status); }
    if (endedAt) { updates.push('endedAt = ?'); values.push(endedAt); }

    if (updates.length > 0) {
      values.push(req.params.id);
      db.prepare(`UPDATE calls SET ${updates.join(', ')} WHERE id = ?`).run(...values);
    }

    res.json({ message: 'Call updated' });
  } catch (err) {
    console.error('[Calls] Update error:', err);
    res.status(500).json({ error: 'Failed to update call' });
  }
});

module.exports = router;
