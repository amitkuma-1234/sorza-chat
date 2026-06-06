const express = require('express');
const router = express.Router();
const { getDb } = require('../database/db');
const { authenticateToken } = require('../middleware/auth');
const { validateEmail, validatePassword } = require('../utils/validators');
const { getISOTimestamp } = require('../utils/helpers');
const bcrypt = require('bcryptjs');

router.get('/search', authenticateToken, (req, res) => {
  try {
    const { q } = req.query;
    if (!q || q.trim().length < 1) {
      return res.json({ users: [] });
    }

    const db = getDb();
    const searchTerm = `%${q.trim()}%`;
    const users = db.prepare(`
      SELECT id, fullName, username, avatar, bio, isOnline, lastSeen
      FROM users
      WHERE id != ? AND (
        LOWER(fullName) LIKE LOWER(?) OR
        LOWER(username) LIKE LOWER(?)
      )
      AND id NOT IN (SELECT blockedId FROM blocked_users WHERE blockerId = ?)
      AND id NOT IN (SELECT blockerId FROM blocked_users WHERE blockedId = ?)
      LIMIT 20
    `).all(req.user.id, searchTerm, searchTerm, req.user.id, req.user.id);

    res.json({ users });
  } catch (err) {
    console.error('[Users] Search error:', err);
    res.status(500).json({ error: 'Search failed' });
  }
});

router.get('/search-email', authenticateToken, (req, res) => {
  try {
    const { email } = req.query;
    if (!email || email.trim().length < 1) {
      return res.json({ users: [] });
    }

    const db = getDb();
    const users = db.prepare(`
      SELECT id, fullName, username, email, avatar, bio, isOnline, lastSeen
      FROM users
      WHERE id != ? AND LOWER(email) = LOWER(?)
      AND id NOT IN (SELECT blockedId FROM blocked_users WHERE blockerId = ?)
      AND id NOT IN (SELECT blockerId FROM blocked_users WHERE blockedId = ?)
    `).all(req.user.id, email.trim(), req.user.id, req.user.id);

    res.json({ users });
  } catch (err) {
    console.error('[Users] Search by email error:', err);
    res.status(500).json({ error: 'Search failed' });
  }
});

router.get('/blocked', authenticateToken, (req, res) => {
  try {
    const db = getDb();
    const blocked = db.prepare(`
      SELECT u.id, u.fullName, u.username, u.avatar, b.blockedAt
      FROM blocked_users b
      JOIN users u ON u.id = b.blockedId
      WHERE b.blockerId = ?
    `).all(req.user.id);
    res.json({ blocked });
  } catch (err) {
    console.error('[Users] Get blocked error:', err);
    res.status(500).json({ error: 'Failed to get blocked users' });
  }
});

router.get('/settings', authenticateToken, (req, res) => {
  try {
    const db = getDb();
    const settings = db.prepare('SELECT * FROM settings WHERE userId = ?').get(req.user.id);
    res.json({ settings: settings || { theme: 'dark', lastSeenPrivacy: 'everyone', readReceipts: 1, profileVisibility: 'everyone' } });
  } catch (err) {
    console.error('[Users] Get settings error:', err);
    res.status(500).json({ error: 'Failed to get settings' });
  }
});

router.put('/settings', authenticateToken, (req, res) => {
  try {
    const { theme, lastSeenPrivacy, readReceipts, profileVisibility } = req.body;
    const db = getDb();

    const existing = db.prepare('SELECT userId FROM settings WHERE userId = ?').get(req.user.id);
    if (existing) {
      const updates = [];
      const values = [];
      if (theme !== undefined) { updates.push('theme = ?'); values.push(theme); }
      if (lastSeenPrivacy !== undefined) { updates.push('lastSeenPrivacy = ?'); values.push(lastSeenPrivacy); }
      if (readReceipts !== undefined) { updates.push('readReceipts = ?'); values.push(readReceipts ? 1 : 0); }
      if (profileVisibility !== undefined) { updates.push('profileVisibility = ?'); values.push(profileVisibility); }

      if (updates.length > 0) {
        values.push(req.user.id);
        db.prepare(`UPDATE settings SET ${updates.join(', ')} WHERE userId = ?`).run(...values);
      }
    } else {
      db.prepare('INSERT INTO settings (userId, theme, lastSeenPrivacy, readReceipts, profileVisibility) VALUES (?, ?, ?, ?, ?)').run(
        req.user.id,
        theme || 'dark',
        lastSeenPrivacy || 'everyone',
        readReceipts !== undefined ? (readReceipts ? 1 : 0) : 1,
        profileVisibility || 'everyone'
      );
    }

    const settings = db.prepare('SELECT * FROM settings WHERE userId = ?').get(req.user.id);
    res.json({ settings });
  } catch (err) {
    console.error('[Users] Update settings error:', err);
    res.status(500).json({ error: 'Failed to update settings' });
  }
});

router.put('/profile', authenticateToken, (req, res) => {
  try {
    const { fullName, username, bio, avatar } = req.body;
    const db = getDb();
    const updates = [];
    const values = [];

    if (fullName !== undefined) { updates.push('fullName = ?'); values.push(fullName.trim()); }
    if (username !== undefined) {
      const existing = db.prepare('SELECT id FROM users WHERE LOWER(username) = LOWER(?) AND id != ?').get(username.trim(), req.user.id);
      if (existing) return res.status(409).json({ error: 'Username already taken' });
      updates.push('username = ?'); values.push(username.trim());
    }
    if (bio !== undefined) { updates.push('bio = ?'); values.push(bio); }
    if (avatar !== undefined) { updates.push('avatar = ?'); values.push(avatar); }

    if (updates.length > 0) {
      values.push(req.user.id);
      db.prepare(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`).run(...values);
    }

    const user = db.prepare('SELECT id, fullName, username, email, avatar, bio, isOnline, lastSeen, createdAt FROM users WHERE id = ?').get(req.user.id);
    res.json({ user });
  } catch (err) {
    console.error('[Users] Update profile error:', err);
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

router.put('/password', authenticateToken, (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current and new passwords are required' });
    }

    const db = getDb();
    const user = db.prepare('SELECT passwordHash FROM users WHERE id = ?').get(req.user.id);

    if (!bcrypt.compareSync(currentPassword, user.passwordHash)) {
      return res.status(401).json({ error: 'Current password is incorrect' });
    }

    const passwordCheck = validatePassword(newPassword);
    if (!passwordCheck.valid) {
      return res.status(400).json({ error: passwordCheck.errors[0] });
    }

    const passwordHash = bcrypt.hashSync(newPassword, 12);
    db.prepare('UPDATE users SET passwordHash = ? WHERE id = ?').run(passwordHash, req.user.id);

    res.json({ message: 'Password changed successfully' });
  } catch (err) {
    console.error('[Users] Change password error:', err);
    res.status(500).json({ error: 'Failed to change password' });
  }
});

router.put('/email', authenticateToken, (req, res) => {
  try {
    const { newEmail, password } = req.body;
    if (!newEmail || !password) {
      return res.status(400).json({ error: 'New email and password are required' });
    }

    if (!validateEmail(newEmail)) {
      return res.status(400).json({ error: 'Invalid email format' });
    }

    const db = getDb();
    const user = db.prepare('SELECT passwordHash FROM users WHERE id = ?').get(req.user.id);

    if (!bcrypt.compareSync(password, user.passwordHash)) {
      return res.status(401).json({ error: 'Password is incorrect' });
    }

    const existing = db.prepare('SELECT id FROM users WHERE LOWER(email) = LOWER(?) AND id != ?').get(newEmail.trim(), req.user.id);
    if (existing) {
      return res.status(409).json({ error: 'Email already in use' });
    }

    db.prepare('UPDATE users SET email = ? WHERE id = ?').run(newEmail.trim().toLowerCase(), req.user.id);

    res.json({ message: 'Email changed successfully', email: newEmail.trim().toLowerCase() });
  } catch (err) {
    console.error('[Users] Change email error:', err);
    res.status(500).json({ error: 'Failed to change email' });
  }
});

router.post('/block/:id', authenticateToken, (req, res) => {
  try {
    const blockedId = req.params.id;
    if (blockedId === req.user.id) {
      return res.status(400).json({ error: 'Cannot block yourself' });
    }

    const db = getDb();
    const targetUser = db.prepare('SELECT id FROM users WHERE id = ?').get(blockedId);
    if (!targetUser) {
      return res.status(404).json({ error: 'User not found' });
    }

    const existing = db.prepare('SELECT blockerId FROM blocked_users WHERE blockerId = ? AND blockedId = ?').get(req.user.id, blockedId);
    if (existing) {
      return res.status(409).json({ error: 'User already blocked' });
    }

    db.prepare('INSERT INTO blocked_users (blockerId, blockedId) VALUES (?, ?)').run(req.user.id, blockedId);
    res.json({ message: 'User blocked' });
  } catch (err) {
    console.error('[Users] Block error:', err);
    res.status(500).json({ error: 'Failed to block user' });
  }
});

router.delete('/block/:id', authenticateToken, (req, res) => {
  try {
    const db = getDb();
    db.prepare('DELETE FROM blocked_users WHERE blockerId = ? AND blockedId = ?').run(req.user.id, req.params.id);
    res.json({ message: 'User unblocked' });
  } catch (err) {
    console.error('[Users] Unblock error:', err);
    res.status(500).json({ error: 'Failed to unblock user' });
  }
});

router.get('/:id', authenticateToken, (req, res) => {
  try {
    const db = getDb();
    const user = db.prepare('SELECT id, fullName, username, avatar, bio, isOnline, lastSeen, createdAt FROM users WHERE id = ?').get(req.params.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json({ user });
  } catch (err) {
    console.error('[Users] Get user error:', err);
    res.status(500).json({ error: 'Failed to get user' });
  }
});

module.exports = router;
