const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const router = express.Router();
const { getDb } = require('../database/db');
const config = require('../config');
const { authenticateToken } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimiter');
const { validateEmail, validatePassword, validateUsername, validateRequired } = require('../utils/validators');
const { generateId, getISOTimestamp, getExpiryTimestamp } = require('../utils/helpers');

router.post('/register', authLimiter, (req, res) => {
  try {
    const missing = validateRequired(['fullName', 'username', 'email', 'password', 'confirmPassword'], req.body);
    if (missing.length > 0) {
      return res.status(400).json({ error: `Missing required fields: ${missing.join(', ')}` });
    }

    const { fullName, username, email, password, confirmPassword } = req.body;

    if (password !== confirmPassword) {
      return res.status(400).json({ error: 'Passwords do not match' });
    }

    const usernameCheck = validateUsername(username);
    if (!usernameCheck.valid) {
      return res.status(400).json({ error: usernameCheck.error });
    }

    if (!validateEmail(email)) {
      return res.status(400).json({ error: 'Invalid email format' });
    }

    const passwordCheck = validatePassword(password);
    if (!passwordCheck.valid) {
      return res.status(400).json({ error: passwordCheck.errors[0], errors: passwordCheck.errors });
    }

    const db = getDb();

    const existingUsername = db.prepare('SELECT id FROM users WHERE LOWER(username) = LOWER(?)').get(username);
    if (existingUsername) {
      return res.status(409).json({ error: 'Username already taken' });
    }

    const existingEmail = db.prepare('SELECT id FROM users WHERE LOWER(email) = LOWER(?)').get(email);
    if (existingEmail) {
      return res.status(409).json({ error: 'Email already registered' });
    }

    const passwordHash = bcrypt.hashSync(password, 12);
    const userId = generateId();
    const now = getISOTimestamp();

    db.prepare(`
      INSERT INTO users (id, fullName, username, email, passwordHash, createdAt, isOnline, lastSeen)
      VALUES (?, ?, ?, ?, ?, ?, 1, ?)
    `).run(userId, fullName.trim(), username.trim(), email.trim().toLowerCase(), passwordHash, now, now);

    db.prepare(`
      INSERT INTO settings (userId) VALUES (?)
    `).run(userId);

    const token = jwt.sign({ userId }, config.jwtSecret, { expiresIn: config.jwtExpiresIn });

    res.status(201).json({
      token,
      user: {
        id: userId,
        fullName: fullName.trim(),
        username: username.trim(),
        email: email.trim().toLowerCase(),
        avatar: null,
        bio: '',
        isOnline: true,
        createdAt: now
      }
    });
  } catch (err) {
    console.error('[Auth] Register error:', err);
    res.status(500).json({ error: 'Registration failed' });
  }
});

router.post('/login', authLimiter, (req, res) => {
  try {
    const missing = validateRequired(['email', 'password'], req.body);
    if (missing.length > 0) {
      return res.status(400).json({ error: `Missing required fields: ${missing.join(', ')}` });
    }

    const { email, password } = req.body;
    const db = getDb();

    const user = db.prepare('SELECT * FROM users WHERE LOWER(email) = LOWER(?)').get(email.trim());
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const validPassword = bcrypt.compareSync(password, user.passwordHash);
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const now = getISOTimestamp();
    db.prepare('UPDATE users SET isOnline = 1, lastSeen = ? WHERE id = ?').run(now, user.id);

    const token = jwt.sign({ userId: user.id }, config.jwtSecret, { expiresIn: config.jwtExpiresIn });

    res.json({
      token,
      user: {
        id: user.id,
        fullName: user.fullName,
        username: user.username,
        email: user.email,
        avatar: user.avatar,
        bio: user.bio,
        isOnline: true,
        lastSeen: now,
        createdAt: user.createdAt
      }
    });
  } catch (err) {
    console.error('[Auth] Login error:', err);
    res.status(500).json({ error: 'Login failed' });
  }
});

router.post('/logout', authenticateToken, (req, res) => {
  try {
    const db = getDb();
    const now = getISOTimestamp();
    db.prepare('UPDATE users SET isOnline = 0, lastSeen = ? WHERE id = ?').run(now, req.user.id);
    res.json({ message: 'Logged out successfully' });
  } catch (err) {
    console.error('[Auth] Logout error:', err);
    res.status(500).json({ error: 'Logout failed' });
  }
});

router.get('/me', authenticateToken, (req, res) => {
  try {
    const db = getDb();
    const settings = db.prepare('SELECT * FROM settings WHERE userId = ?').get(req.user.id);
    res.json({ user: req.user, settings: settings || {} });
  } catch (err) {
    console.error('[Auth] Get me error:', err);
    res.status(500).json({ error: 'Failed to get user info' });
  }
});

router.post('/forgot-password', authLimiter, (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ error: 'Email is required' });
    }

    const db = getDb();
    const user = db.prepare('SELECT id, email FROM users WHERE LOWER(email) = LOWER(?)').get(email.trim());

    if (!user) {
      return res.json({ message: 'If an account exists with that email, a reset token has been generated.' });
    }

    const token = generateId();
    const expiresAt = getExpiryTimestamp(0.5);

    db.prepare(`
      INSERT INTO password_reset_tokens (id, userId, token, expiresAt)
      VALUES (?, ?, ?, ?)
    `).run(generateId(), user.id, token, expiresAt);

    console.log(`\n[PASSWORD RESET] Token for ${user.email}: ${token}\n`);

    res.json({ message: 'If an account exists with that email, a reset token has been generated.', token });
  } catch (err) {
    console.error('[Auth] Forgot password error:', err);
    res.status(500).json({ error: 'Failed to process request' });
  }
});

router.post('/reset-password', authLimiter, (req, res) => {
  try {
    const missing = validateRequired(['token', 'newPassword'], req.body);
    if (missing.length > 0) {
      return res.status(400).json({ error: `Missing required fields: ${missing.join(', ')}` });
    }

    const { token, newPassword } = req.body;

    const passwordCheck = validatePassword(newPassword);
    if (!passwordCheck.valid) {
      return res.status(400).json({ error: passwordCheck.errors[0], errors: passwordCheck.errors });
    }

    const db = getDb();
    const resetToken = db.prepare(`
      SELECT * FROM password_reset_tokens
      WHERE token = ? AND used = 0 AND expiresAt > datetime('now')
    `).get(token);

    if (!resetToken) {
      return res.status(400).json({ error: 'Invalid or expired reset token' });
    }

    const passwordHash = bcrypt.hashSync(newPassword, 12);
    db.prepare('UPDATE users SET passwordHash = ? WHERE id = ?').run(passwordHash, resetToken.userId);
    db.prepare('UPDATE password_reset_tokens SET used = 1 WHERE id = ?').run(resetToken.id);

    res.json({ message: 'Password reset successfully' });
  } catch (err) {
    console.error('[Auth] Reset password error:', err);
    res.status(500).json({ error: 'Failed to reset password' });
  }
});

router.get('/check-username/:username', (req, res) => {
  try {
    const db = getDb();
    const existing = db.prepare('SELECT id FROM users WHERE LOWER(username) = LOWER(?)').get(req.params.username);
    res.json({ available: !existing });
  } catch (err) {
    res.status(500).json({ error: 'Check failed' });
  }
});

router.get('/check-email/:email', (req, res) => {
  try {
    const db = getDb();
    const existing = db.prepare('SELECT id FROM users WHERE LOWER(email) = LOWER(?)').get(req.params.email);
    res.json({ available: !existing });
  } catch (err) {
    res.status(500).json({ error: 'Check failed' });
  }
});

module.exports = router;
