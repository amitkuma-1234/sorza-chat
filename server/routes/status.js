const express = require('express');
const router = express.Router();
const { getDb } = require('../database/db');
const { authenticateToken } = require('../middleware/auth');
const { generateId, getISOTimestamp, getExpiryTimestamp } = require('../utils/helpers');
const config = require('../config');

router.post('/', authenticateToken, (req, res) => {
  try {
    const { type, content, mediaUrl, backgroundColor, fontStyle, privacy = 'everyone' } = req.body;
    if (!type) return res.status(400).json({ error: 'Status type is required' });
    if (type === 'text' && (!content || content.trim() === '')) return res.status(400).json({ error: 'Content is required for text status' });
    if (['image', 'video', 'voice'].includes(type) && !mediaUrl) return res.status(400).json({ error: 'Media URL is required' });

    const db = getDb();
    const statusId = generateId();
    const now = getISOTimestamp();
    const expiresAt = getExpiryTimestamp(config.statusExpiryHours);

    db.prepare(`
      INSERT INTO statuses (id, userId, type, content, mediaUrl, backgroundColor, fontStyle, privacy, expiresAt, createdAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(statusId, req.user.id, type, content || '', mediaUrl || null, backgroundColor || '#075e54', fontStyle || 'normal', privacy, expiresAt, now);

    const status = db.prepare('SELECT * FROM statuses WHERE id = ?').get(statusId);
    status.viewCount = 0;
    status.views = [];

    res.status(201).json({ status });
  } catch (err) {
    console.error('[Status] Create error:', err);
    res.status(500).json({ error: 'Failed to create status' });
  }
});

router.get('/', authenticateToken, (req, res) => {
  try {
    const db = getDb();
    db.prepare("DELETE FROM statuses WHERE expiresAt <= datetime('now')").run();

    const users = db.prepare(`
      SELECT DISTINCT u.id, u.fullName, u.username, u.avatar
      FROM users u
      JOIN statuses s ON s.userId = u.id
      WHERE u.id != ?
      AND s.expiresAt > datetime('now')
      AND u.id NOT IN (SELECT blockedId FROM blocked_users WHERE blockerId = ?)
      AND u.id NOT IN (SELECT blockerId FROM blocked_users WHERE blockedId = ?)
    `).all(req.user.id, req.user.id, req.user.id);

    for (const user of users) {
      user.statuses = db.prepare(`
        SELECT s.*, EXISTS(SELECT 1 FROM status_views WHERE statusId = s.id AND viewerId = ?) as viewed
        FROM statuses s
        WHERE s.userId = ? AND s.expiresAt > datetime('now')
        ORDER BY s.createdAt ASC
      `).all(req.user.id, user.id);
      user.hasUnviewed = user.statuses.some(s => !s.viewed);
    }

    res.json({ users });
  } catch (err) {
    console.error('[Status] Get all error:', err);
    res.status(500).json({ error: 'Failed to get statuses' });
  }
});

router.get('/mine', authenticateToken, (req, res) => {
  try {
    const db = getDb();
    const statuses = db.prepare(`
      SELECT * FROM statuses WHERE userId = ? AND expiresAt > datetime('now')
      ORDER BY createdAt ASC
    `).all(req.user.id);

    for (const s of statuses) {
      s.views = db.prepare(`
        SELECT sv.viewedAt, u.id as viewerId, u.fullName, u.avatar
        FROM status_views sv JOIN users u ON u.id = sv.viewerId
        WHERE sv.statusId = ?
      `).all(s.id);
      s.viewCount = s.views.length;
    }

    res.json({ statuses });
  } catch (err) {
    console.error('[Status] Get mine error:', err);
    res.status(500).json({ error: 'Failed to get statuses' });
  }
});

router.delete('/:id', authenticateToken, (req, res) => {
  try {
    const db = getDb();
    const status = db.prepare('SELECT * FROM statuses WHERE id = ? AND userId = ?').get(req.params.id, req.user.id);
    if (!status) return res.status(404).json({ error: 'Status not found' });

    db.prepare('DELETE FROM status_views WHERE statusId = ?').run(req.params.id);
    db.prepare('DELETE FROM statuses WHERE id = ?').run(req.params.id);
    res.json({ message: 'Status deleted' });
  } catch (err) {
    console.error('[Status] Delete error:', err);
    res.status(500).json({ error: 'Failed to delete status' });
  }
});

router.post('/:id/view', authenticateToken, (req, res) => {
  try {
    const db = getDb();
    const existing = db.prepare('SELECT statusId FROM status_views WHERE statusId = ? AND viewerId = ?').get(req.params.id, req.user.id);
    if (!existing) {
      db.prepare('INSERT INTO status_views (statusId, viewerId) VALUES (?, ?)').run(req.params.id, req.user.id);
    }
    res.json({ message: 'Status viewed' });
  } catch (err) {
    console.error('[Status] View error:', err);
    res.status(500).json({ error: 'Failed to mark as viewed' });
  }
});

router.get('/:id/viewers', authenticateToken, (req, res) => {
  try {
    const db = getDb();
    const status = db.prepare('SELECT * FROM statuses WHERE id = ? AND userId = ?').get(req.params.id, req.user.id);
    if (!status) return res.status(404).json({ error: 'Status not found or not yours' });

    const viewers = db.prepare(`
      SELECT u.id, u.fullName, u.avatar, sv.viewedAt
      FROM status_views sv JOIN users u ON u.id = sv.viewerId
      WHERE sv.statusId = ?
      ORDER BY sv.viewedAt DESC
    `).all(req.params.id);

    res.json({ viewers });
  } catch (err) {
    console.error('[Status] Get viewers error:', err);
    res.status(500).json({ error: 'Failed to get viewers' });
  }
});

module.exports = router;
