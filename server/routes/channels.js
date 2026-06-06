const express = require('express');
const router = express.Router();
const { getDb } = require('../database/db');
const { authenticateToken } = require('../middleware/auth');
const { generateId, getISOTimestamp } = require('../utils/helpers');

router.post('/', authenticateToken, (req, res) => {
  try {
    const { name, description, type = 'public' } = req.body;
    if (!name || name.trim() === '') return res.status(400).json({ error: 'Channel name is required' });

    const db = getDb();
    const channelId = generateId();
    const now = getISOTimestamp();

    db.prepare('INSERT INTO channels (id, name, description, type, createdBy, createdAt) VALUES (?, ?, ?, ?, ?, ?)').run(channelId, name.trim(), description || '', type, req.user.id, now);
    db.prepare('INSERT INTO channel_followers (channelId, userId, followedAt) VALUES (?, ?, ?)').run(channelId, req.user.id, now);

    const channel = db.prepare('SELECT * FROM channels WHERE id = ?').get(channelId);
    channel.followerCount = 1;
    channel.isFollowing = true;
    channel.isOwner = true;

    res.status(201).json({ channel });
  } catch (err) {
    console.error('[Channels] Create error:', err);
    res.status(500).json({ error: 'Failed to create channel' });
  }
});

router.get('/', authenticateToken, (req, res) => {
  try {
    const db = getDb();
    const channels = db.prepare(`
      SELECT c.*,
        (SELECT COUNT(*) FROM channel_followers WHERE channelId = c.id) as followerCount,
        EXISTS(SELECT 1 FROM channel_followers WHERE channelId = c.id AND userId = ?) as isFollowing,
        u.fullName as creatorName
      FROM channels c
      JOIN users u ON u.id = c.createdBy
      WHERE c.type = 'public'
        OR c.createdBy = ?
        OR EXISTS(SELECT 1 FROM channel_followers WHERE channelId = c.id AND userId = ?)
      ORDER BY c.createdAt DESC
    `).all(req.user.id, req.user.id, req.user.id);

    for (const ch of channels) {
      ch.isOwner = ch.createdBy === req.user.id;
      ch.isFollowing = !!ch.isFollowing;
    }

    res.json({ channels });
  } catch (err) {
    console.error('[Channels] List error:', err);
    res.status(500).json({ error: 'Failed to get channels' });
  }
});

router.get('/:id', authenticateToken, (req, res) => {
  try {
    const db = getDb();
    const channel = db.prepare('SELECT * FROM channels WHERE id = ?').get(req.params.id);
    if (!channel) return res.status(404).json({ error: 'Channel not found' });

    channel.followerCount = db.prepare('SELECT COUNT(*) as count FROM channel_followers WHERE channelId = ?').get(req.params.id).count;
    channel.isFollowing = !!db.prepare('SELECT channelId FROM channel_followers WHERE channelId = ? AND userId = ?').get(req.params.id, req.user.id);
    channel.isOwner = channel.createdBy === req.user.id;

    res.json({ channel });
  } catch (err) {
    console.error('[Channels] Get error:', err);
    res.status(500).json({ error: 'Failed to get channel' });
  }
});

router.put('/:id', authenticateToken, (req, res) => {
  try {
    const db = getDb();
    const channel = db.prepare('SELECT * FROM channels WHERE id = ?').get(req.params.id);
    if (!channel) return res.status(404).json({ error: 'Channel not found' });
    if (channel.createdBy !== req.user.id) return res.status(403).json({ error: 'Only the creator can edit' });

    const { name, description, type, avatar } = req.body;
    const updates = []; const values = [];
    if (name !== undefined) { updates.push('name = ?'); values.push(name.trim()); }
    if (description !== undefined) { updates.push('description = ?'); values.push(description); }
    if (type !== undefined) { updates.push('type = ?'); values.push(type); }
    if (avatar !== undefined) { updates.push('avatar = ?'); values.push(avatar); }

    if (updates.length > 0) {
      values.push(req.params.id);
      db.prepare(`UPDATE channels SET ${updates.join(', ')} WHERE id = ?`).run(...values);
    }

    const updated = db.prepare('SELECT * FROM channels WHERE id = ?').get(req.params.id);
    res.json({ channel: updated });
  } catch (err) {
    console.error('[Channels] Update error:', err);
    res.status(500).json({ error: 'Failed to update channel' });
  }
});

router.delete('/:id', authenticateToken, (req, res) => {
  try {
    const db = getDb();
    const channel = db.prepare('SELECT * FROM channels WHERE id = ?').get(req.params.id);
    if (!channel) return res.status(404).json({ error: 'Channel not found' });
    if (channel.createdBy !== req.user.id) return res.status(403).json({ error: 'Only the creator can delete' });

    db.transaction(() => {
      db.prepare('DELETE FROM channel_post_reactions WHERE postId IN (SELECT id FROM channel_posts WHERE channelId = ?)').run(req.params.id);
      db.prepare('DELETE FROM channel_posts WHERE channelId = ?').run(req.params.id);
      db.prepare('DELETE FROM channel_followers WHERE channelId = ?').run(req.params.id);
      db.prepare('DELETE FROM channels WHERE id = ?').run(req.params.id);
    })();

    res.json({ message: 'Channel deleted' });
  } catch (err) {
    console.error('[Channels] Delete error:', err);
    res.status(500).json({ error: 'Failed to delete channel' });
  }
});

router.post('/:id/follow', authenticateToken, (req, res) => {
  try {
    const db = getDb();
    const existing = db.prepare('SELECT channelId FROM channel_followers WHERE channelId = ? AND userId = ?').get(req.params.id, req.user.id);
    if (existing) return res.json({ message: 'Already following' });

    db.prepare('INSERT INTO channel_followers (channelId, userId) VALUES (?, ?)').run(req.params.id, req.user.id);
    res.json({ message: 'Now following channel' });
  } catch (err) {
    console.error('[Channels] Follow error:', err);
    res.status(500).json({ error: 'Failed to follow channel' });
  }
});

router.delete('/:id/follow', authenticateToken, (req, res) => {
  try {
    const db = getDb();
    db.prepare('DELETE FROM channel_followers WHERE channelId = ? AND userId = ?').run(req.params.id, req.user.id);
    res.json({ message: 'Unfollowed channel' });
  } catch (err) {
    console.error('[Channels] Unfollow error:', err);
    res.status(500).json({ error: 'Failed to unfollow channel' });
  }
});

router.post('/:id/posts', authenticateToken, (req, res) => {
  try {
    const db = getDb();
    const channel = db.prepare('SELECT * FROM channels WHERE id = ?').get(req.params.id);
    if (!channel) return res.status(404).json({ error: 'Channel not found' });
    if (channel.createdBy !== req.user.id) return res.status(403).json({ error: 'Only the creator can post' });

    const { content, mediaUrl, mediaType, type = 'text' } = req.body;
    const postId = generateId();
    const now = getISOTimestamp();

    db.prepare('INSERT INTO channel_posts (id, channelId, authorId, content, mediaUrl, mediaType, type, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(postId, req.params.id, req.user.id, content || '', mediaUrl || null, mediaType || null, type, now);

    const post = db.prepare(`
      SELECT cp.*, u.fullName as authorName, u.avatar as authorAvatar
      FROM channel_posts cp JOIN users u ON u.id = cp.authorId
      WHERE cp.id = ?
    `).get(postId);
    post.reactions = [];

    res.status(201).json({ post });
  } catch (err) {
    console.error('[Channels] Create post error:', err);
    res.status(500).json({ error: 'Failed to create post' });
  }
});

router.get('/:id/posts', authenticateToken, (req, res) => {
  try {
    const db = getDb();
    const { before, limit = 30 } = req.query;
    let query = `
      SELECT cp.*, u.fullName as authorName, u.avatar as authorAvatar
      FROM channel_posts cp JOIN users u ON u.id = cp.authorId
      WHERE cp.channelId = ?
    `;
    const params = [req.params.id];
    if (before) { query += ' AND cp.createdAt < ?'; params.push(before); }
    query += ' ORDER BY cp.createdAt DESC LIMIT ?';
    params.push(parseInt(limit));

    const posts = db.prepare(query).all(...params);
    for (const post of posts) {
      post.reactions = db.prepare(`
        SELECT cpr.emoji, cpr.userId, u.fullName as userName
        FROM channel_post_reactions cpr JOIN users u ON u.id = cpr.userId
        WHERE cpr.postId = ?
      `).all(post.id);
    }

    res.json({ posts: posts.reverse() });
  } catch (err) {
    console.error('[Channels] Get posts error:', err);
    res.status(500).json({ error: 'Failed to get posts' });
  }
});

router.post('/posts/:id/react', authenticateToken, (req, res) => {
  try {
    const { emoji } = req.body;
    if (!emoji) return res.status(400).json({ error: 'Emoji is required' });

    const db = getDb();
    const existing = db.prepare('SELECT postId FROM channel_post_reactions WHERE postId = ? AND userId = ?').get(req.params.id, req.user.id);
    if (existing) {
      db.prepare('UPDATE channel_post_reactions SET emoji = ? WHERE postId = ? AND userId = ?').run(emoji, req.params.id, req.user.id);
    } else {
      db.prepare('INSERT INTO channel_post_reactions (postId, userId, emoji) VALUES (?, ?, ?)').run(req.params.id, req.user.id, emoji);
    }

    const reactions = db.prepare(`
      SELECT cpr.emoji, cpr.userId, u.fullName as userName
      FROM channel_post_reactions cpr JOIN users u ON u.id = cpr.userId
      WHERE cpr.postId = ?
    `).all(req.params.id);

    res.json({ reactions });
  } catch (err) {
    console.error('[Channels] React error:', err);
    res.status(500).json({ error: 'Failed to react' });
  }
});

router.post('/:id/polls', authenticateToken, (req, res) => {
  try {
    const { question, options, allowMultiple = false } = req.body;
    if (!question || !options || options.length < 2) return res.status(400).json({ error: 'Question and 2+ options required' });

    const db = getDb();
    const channel = db.prepare('SELECT * FROM channels WHERE id = ?').get(req.params.id);
    if (!channel) return res.status(404).json({ error: 'Channel not found' });
    if (channel.createdBy !== req.user.id) return res.status(403).json({ error: 'Only creator can create polls' });

    const pollId = generateId();
    const now = getISOTimestamp();

    db.transaction(() => {
      db.prepare('INSERT INTO polls (id, channelId, question, createdBy, allowMultiple, createdAt) VALUES (?, ?, ?, ?, ?, ?)').run(pollId, req.params.id, question, req.user.id, allowMultiple ? 1 : 0, now);
      for (const optText of options) {
        db.prepare('INSERT INTO poll_options (id, pollId, text) VALUES (?, ?, ?)').run(generateId(), pollId, optText);
      }
    })();

    const poll = db.prepare('SELECT * FROM polls WHERE id = ?').get(pollId);
    poll.options = db.prepare('SELECT * FROM poll_options WHERE pollId = ?').all(pollId);
    for (const opt of poll.options) { opt.votes = []; opt.voteCount = 0; }

    res.status(201).json({ poll });
  } catch (err) {
    console.error('[Channels] Create poll error:', err);
    res.status(500).json({ error: 'Failed to create poll' });
  }
});

module.exports = router;
