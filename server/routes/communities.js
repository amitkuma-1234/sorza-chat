const express = require('express');
const router = express.Router();
const { getDb } = require('../database/db');
const { authenticateToken } = require('../middleware/auth');
const { generateId, getISOTimestamp } = require('../utils/helpers');

router.post('/', authenticateToken, (req, res) => {
  try {
    const { name, description } = req.body;
    if (!name || name.trim() === '') return res.status(400).json({ error: 'Community name is required' });

    const db = getDb();
    const communityId = generateId();
    const now = getISOTimestamp();

    db.prepare('INSERT INTO communities (id, name, description, createdBy, createdAt) VALUES (?, ?, ?, ?, ?)').run(communityId, name.trim(), description || '', req.user.id, now);
    db.prepare('INSERT INTO community_members (communityId, userId, role, joinedAt) VALUES (?, ?, ?, ?)').run(communityId, req.user.id, 'admin', now);

    const community = db.prepare('SELECT * FROM communities WHERE id = ?').get(communityId);
    community.memberCount = 1;
    community.isOwner = true;
    community.isMember = true;

    res.status(201).json({ community });
  } catch (err) {
    console.error('[Communities] Create error:', err);
    res.status(500).json({ error: 'Failed to create community' });
  }
});

router.get('/', authenticateToken, (req, res) => {
  try {
    const db = getDb();
    const communities = db.prepare(`
      SELECT c.*,
        (SELECT COUNT(*) FROM community_members WHERE communityId = c.id) as memberCount,
        EXISTS(SELECT 1 FROM community_members WHERE communityId = c.id AND userId = ?) as isMember,
        u.fullName as creatorName
      FROM communities c
      JOIN users u ON u.id = c.createdBy
      WHERE EXISTS(SELECT 1 FROM community_members WHERE communityId = c.id AND userId = ?)
      ORDER BY c.createdAt DESC
    `).all(req.user.id, req.user.id);

    for (const c of communities) {
      c.isOwner = c.createdBy === req.user.id;
      c.isMember = !!c.isMember;
    }

    res.json({ communities });
  } catch (err) {
    console.error('[Communities] List error:', err);
    res.status(500).json({ error: 'Failed to get communities' });
  }
});

router.get('/:id', authenticateToken, (req, res) => {
  try {
    const db = getDb();
    const community = db.prepare('SELECT * FROM communities WHERE id = ?').get(req.params.id);
    if (!community) return res.status(404).json({ error: 'Community not found' });

    community.memberCount = db.prepare('SELECT COUNT(*) as count FROM community_members WHERE communityId = ?').get(req.params.id).count;
    community.isOwner = community.createdBy === req.user.id;
    community.isMember = !!db.prepare('SELECT communityId FROM community_members WHERE communityId = ? AND userId = ?').get(req.params.id, req.user.id);

    const members = db.prepare(`
      SELECT u.id, u.fullName, u.username, u.avatar, cm.role, cm.joinedAt
      FROM community_members cm JOIN users u ON u.id = cm.userId
      WHERE cm.communityId = ?
    `).all(req.params.id);

    const groups = db.prepare(`
      SELECT g.id, g.chatId, g.name, g.description, g.avatar, g.createdAt
      FROM community_groups cg JOIN groups_table g ON g.id = cg.groupId
      WHERE cg.communityId = ?
    `).all(req.params.id);

    res.json({ community, members, groups });
  } catch (err) {
    console.error('[Communities] Get error:', err);
    res.status(500).json({ error: 'Failed to get community' });
  }
});

router.put('/:id', authenticateToken, (req, res) => {
  try {
    const db = getDb();
    const community = db.prepare('SELECT * FROM communities WHERE id = ?').get(req.params.id);
    if (!community) return res.status(404).json({ error: 'Community not found' });

    const member = db.prepare('SELECT role FROM community_members WHERE communityId = ? AND userId = ?').get(req.params.id, req.user.id);
    if (!member || member.role !== 'admin') return res.status(403).json({ error: 'Only admins can edit' });

    const { name, description, avatar } = req.body;
    const updates = []; const values = [];
    if (name !== undefined) { updates.push('name = ?'); values.push(name.trim()); }
    if (description !== undefined) { updates.push('description = ?'); values.push(description); }
    if (avatar !== undefined) { updates.push('avatar = ?'); values.push(avatar); }

    if (updates.length > 0) {
      values.push(req.params.id);
      db.prepare(`UPDATE communities SET ${updates.join(', ')} WHERE id = ?`).run(...values);
    }

    const updated = db.prepare('SELECT * FROM communities WHERE id = ?').get(req.params.id);
    res.json({ community: updated });
  } catch (err) {
    console.error('[Communities] Update error:', err);
    res.status(500).json({ error: 'Failed to update community' });
  }
});

router.delete('/:id', authenticateToken, (req, res) => {
  try {
    const db = getDb();
    const community = db.prepare('SELECT * FROM communities WHERE id = ?').get(req.params.id);
    if (!community) return res.status(404).json({ error: 'Community not found' });
    if (community.createdBy !== req.user.id) return res.status(403).json({ error: 'Only creator can delete' });

    db.transaction(() => {
      db.prepare('DELETE FROM community_announcements WHERE communityId = ?').run(req.params.id);
      db.prepare('DELETE FROM community_groups WHERE communityId = ?').run(req.params.id);
      db.prepare('DELETE FROM community_members WHERE communityId = ?').run(req.params.id);
      db.prepare('DELETE FROM communities WHERE id = ?').run(req.params.id);
    })();

    res.json({ message: 'Community deleted' });
  } catch (err) {
    console.error('[Communities] Delete error:', err);
    res.status(500).json({ error: 'Failed to delete community' });
  }
});

router.post('/:id/join', authenticateToken, (req, res) => {
  try {
    const db = getDb();
    const existing = db.prepare('SELECT communityId FROM community_members WHERE communityId = ? AND userId = ?').get(req.params.id, req.user.id);
    if (existing) return res.json({ message: 'Already a member' });

    db.prepare('INSERT INTO community_members (communityId, userId, role) VALUES (?, ?, ?)').run(req.params.id, req.user.id, 'member');
    res.json({ message: 'Joined community' });
  } catch (err) {
    console.error('[Communities] Join error:', err);
    res.status(500).json({ error: 'Failed to join' });
  }
});

router.post('/:id/groups', authenticateToken, (req, res) => {
  try {
    const { groupId } = req.body;
    if (!groupId) return res.status(400).json({ error: 'groupId is required' });

    const db = getDb();
    const member = db.prepare('SELECT role FROM community_members WHERE communityId = ? AND userId = ?').get(req.params.id, req.user.id);
    if (!member || member.role !== 'admin') return res.status(403).json({ error: 'Only admins can add groups' });

    const group = db.prepare('SELECT * FROM groups_table WHERE id = ?').get(groupId);
    if (!group) return res.status(404).json({ error: 'Group not found' });

    const existing = db.prepare('SELECT communityId FROM community_groups WHERE communityId = ? AND groupId = ?').get(req.params.id, groupId);
    if (existing) return res.json({ message: 'Group already in community' });

    db.prepare('INSERT INTO community_groups (communityId, groupId) VALUES (?, ?)').run(req.params.id, groupId);
    res.json({ message: 'Group added to community' });
  } catch (err) {
    console.error('[Communities] Add group error:', err);
    res.status(500).json({ error: 'Failed to add group' });
  }
});

router.delete('/:id/groups/:groupId', authenticateToken, (req, res) => {
  try {
    const db = getDb();
    const member = db.prepare('SELECT role FROM community_members WHERE communityId = ? AND userId = ?').get(req.params.id, req.user.id);
    if (!member || member.role !== 'admin') return res.status(403).json({ error: 'Only admins can remove groups' });

    db.prepare('DELETE FROM community_groups WHERE communityId = ? AND groupId = ?').run(req.params.id, req.params.groupId);
    res.json({ message: 'Group removed from community' });
  } catch (err) {
    console.error('[Communities] Remove group error:', err);
    res.status(500).json({ error: 'Failed to remove group' });
  }
});

router.post('/:id/announcements', authenticateToken, (req, res) => {
  try {
    const { content } = req.body;
    if (!content || content.trim() === '') return res.status(400).json({ error: 'Content is required' });

    const db = getDb();
    const member = db.prepare('SELECT role FROM community_members WHERE communityId = ? AND userId = ?').get(req.params.id, req.user.id);
    if (!member || member.role !== 'admin') return res.status(403).json({ error: 'Only admins can post announcements' });

    const announcementId = generateId();
    const now = getISOTimestamp();
    db.prepare('INSERT INTO community_announcements (id, communityId, authorId, content, createdAt) VALUES (?, ?, ?, ?, ?)').run(announcementId, req.params.id, req.user.id, content, now);

    const announcement = db.prepare(`
      SELECT ca.*, u.fullName as authorName, u.avatar as authorAvatar
      FROM community_announcements ca JOIN users u ON u.id = ca.authorId
      WHERE ca.id = ?
    `).get(announcementId);

    res.status(201).json({ announcement });
  } catch (err) {
    console.error('[Communities] Announcement error:', err);
    res.status(500).json({ error: 'Failed to post announcement' });
  }
});

router.get('/:id/announcements', authenticateToken, (req, res) => {
  try {
    const db = getDb();
    const announcements = db.prepare(`
      SELECT ca.*, u.fullName as authorName, u.avatar as authorAvatar
      FROM community_announcements ca JOIN users u ON u.id = ca.authorId
      WHERE ca.communityId = ?
      ORDER BY ca.createdAt DESC LIMIT 50
    `).all(req.params.id);

    res.json({ announcements });
  } catch (err) {
    console.error('[Communities] Get announcements error:', err);
    res.status(500).json({ error: 'Failed to get announcements' });
  }
});

module.exports = router;
