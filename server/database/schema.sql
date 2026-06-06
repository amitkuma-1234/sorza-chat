-- Sorza Database Schema
-- All tables start completely empty. No mock data.

PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

-- Users
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  fullName TEXT NOT NULL,
  username TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL UNIQUE,
  passwordHash TEXT NOT NULL,
  avatar TEXT DEFAULT NULL,
  bio TEXT DEFAULT '',
  lastSeen TEXT DEFAULT NULL,
  isOnline INTEGER DEFAULT 0,
  createdAt TEXT NOT NULL DEFAULT (datetime('now'))
);

-- User Settings
CREATE TABLE IF NOT EXISTS settings (
  userId TEXT PRIMARY KEY,
  theme TEXT DEFAULT 'dark' CHECK(theme IN ('dark', 'light')),
  lastSeenPrivacy TEXT DEFAULT 'everyone' CHECK(lastSeenPrivacy IN ('everyone', 'contacts', 'nobody')),
  readReceipts INTEGER DEFAULT 1,
  profileVisibility TEXT DEFAULT 'everyone' CHECK(profileVisibility IN ('everyone', 'contacts', 'nobody')),
  FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
);

-- Chats (direct or group)
CREATE TABLE IF NOT EXISTS chats (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL CHECK(type IN ('direct', 'group')),
  createdAt TEXT NOT NULL DEFAULT (datetime('now')),
  updatedAt TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Chat Participants
CREATE TABLE IF NOT EXISTS chat_participants (
  chatId TEXT NOT NULL,
  userId TEXT NOT NULL,
  role TEXT DEFAULT 'member' CHECK(role IN ('admin', 'member')),
  joinedAt TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (chatId, userId),
  FOREIGN KEY (chatId) REFERENCES chats(id) ON DELETE CASCADE,
  FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
);

-- Messages
CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  chatId TEXT NOT NULL,
  senderId TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'text' CHECK(type IN ('text', 'image', 'video', 'audio', 'document', 'system')),
  content TEXT DEFAULT '',
  mediaUrl TEXT DEFAULT NULL,
  mediaName TEXT DEFAULT NULL,
  mediaSize INTEGER DEFAULT NULL,
  replyToId TEXT DEFAULT NULL,
  forwardedFromId TEXT DEFAULT NULL,
  isEdited INTEGER DEFAULT 0,
  isDeleted INTEGER DEFAULT 0,
  isPinned INTEGER DEFAULT 0,
  createdAt TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (chatId) REFERENCES chats(id) ON DELETE CASCADE,
  FOREIGN KEY (senderId) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (replyToId) REFERENCES messages(id) ON DELETE SET NULL
);

-- Message Status (sent/delivered/read per user)
CREATE TABLE IF NOT EXISTS message_status (
  messageId TEXT NOT NULL,
  userId TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'sent' CHECK(status IN ('sent', 'delivered', 'read')),
  updatedAt TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (messageId, userId),
  FOREIGN KEY (messageId) REFERENCES messages(id) ON DELETE CASCADE,
  FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
);

-- Message Reactions
CREATE TABLE IF NOT EXISTS message_reactions (
  messageId TEXT NOT NULL,
  userId TEXT NOT NULL,
  emoji TEXT NOT NULL,
  createdAt TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (messageId, userId),
  FOREIGN KEY (messageId) REFERENCES messages(id) ON DELETE CASCADE,
  FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
);

-- Starred Messages (per user)
CREATE TABLE IF NOT EXISTS starred_messages (
  messageId TEXT NOT NULL,
  userId TEXT NOT NULL,
  starredAt TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (messageId, userId),
  FOREIGN KEY (messageId) REFERENCES messages(id) ON DELETE CASCADE,
  FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
);

-- Groups
CREATE TABLE IF NOT EXISTS groups_table (
  id TEXT PRIMARY KEY,
  chatId TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  avatar TEXT DEFAULT NULL,
  createdBy TEXT NOT NULL,
  createdAt TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (chatId) REFERENCES chats(id) ON DELETE CASCADE,
  FOREIGN KEY (createdBy) REFERENCES users(id) ON DELETE CASCADE
);

-- Group Members
CREATE TABLE IF NOT EXISTS group_members (
  groupId TEXT NOT NULL,
  userId TEXT NOT NULL,
  role TEXT DEFAULT 'member' CHECK(role IN ('admin', 'member')),
  addedBy TEXT DEFAULT NULL,
  joinedAt TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (groupId, userId),
  FOREIGN KEY (groupId) REFERENCES groups_table(id) ON DELETE CASCADE,
  FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
);

-- Channels
CREATE TABLE IF NOT EXISTS channels (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  avatar TEXT DEFAULT NULL,
  type TEXT DEFAULT 'public' CHECK(type IN ('public', 'private')),
  createdBy TEXT NOT NULL,
  createdAt TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (createdBy) REFERENCES users(id) ON DELETE CASCADE
);

-- Channel Followers
CREATE TABLE IF NOT EXISTS channel_followers (
  channelId TEXT NOT NULL,
  userId TEXT NOT NULL,
  followedAt TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (channelId, userId),
  FOREIGN KEY (channelId) REFERENCES channels(id) ON DELETE CASCADE,
  FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
);

-- Channel Posts
CREATE TABLE IF NOT EXISTS channel_posts (
  id TEXT PRIMARY KEY,
  channelId TEXT NOT NULL,
  authorId TEXT NOT NULL,
  content TEXT DEFAULT '',
  mediaUrl TEXT DEFAULT NULL,
  mediaType TEXT DEFAULT NULL,
  type TEXT DEFAULT 'text' CHECK(type IN ('text', 'image', 'video', 'audio', 'document')),
  createdAt TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (channelId) REFERENCES channels(id) ON DELETE CASCADE,
  FOREIGN KEY (authorId) REFERENCES users(id) ON DELETE CASCADE
);

-- Channel Post Reactions
CREATE TABLE IF NOT EXISTS channel_post_reactions (
  postId TEXT NOT NULL,
  userId TEXT NOT NULL,
  emoji TEXT NOT NULL,
  createdAt TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (postId, userId),
  FOREIGN KEY (postId) REFERENCES channel_posts(id) ON DELETE CASCADE,
  FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
);

-- Communities
CREATE TABLE IF NOT EXISTS communities (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  avatar TEXT DEFAULT NULL,
  createdBy TEXT NOT NULL,
  createdAt TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (createdBy) REFERENCES users(id) ON DELETE CASCADE
);

-- Community Members
CREATE TABLE IF NOT EXISTS community_members (
  communityId TEXT NOT NULL,
  userId TEXT NOT NULL,
  role TEXT DEFAULT 'member' CHECK(role IN ('admin', 'member')),
  joinedAt TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (communityId, userId),
  FOREIGN KEY (communityId) REFERENCES communities(id) ON DELETE CASCADE,
  FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
);

-- Community Groups
CREATE TABLE IF NOT EXISTS community_groups (
  communityId TEXT NOT NULL,
  groupId TEXT NOT NULL,
  addedAt TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (communityId, groupId),
  FOREIGN KEY (communityId) REFERENCES communities(id) ON DELETE CASCADE,
  FOREIGN KEY (groupId) REFERENCES groups_table(id) ON DELETE CASCADE
);

-- Community Announcements
CREATE TABLE IF NOT EXISTS community_announcements (
  id TEXT PRIMARY KEY,
  communityId TEXT NOT NULL,
  authorId TEXT NOT NULL,
  content TEXT NOT NULL,
  createdAt TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (communityId) REFERENCES communities(id) ON DELETE CASCADE,
  FOREIGN KEY (authorId) REFERENCES users(id) ON DELETE CASCADE
);

-- Statuses (auto-expire after 24h)
CREATE TABLE IF NOT EXISTS statuses (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL,
  type TEXT NOT NULL CHECK(type IN ('text', 'image', 'video', 'voice')),
  content TEXT DEFAULT '',
  mediaUrl TEXT DEFAULT NULL,
  backgroundColor TEXT DEFAULT '#075e54',
  fontStyle TEXT DEFAULT 'normal',
  privacy TEXT DEFAULT 'everyone' CHECK(privacy IN ('everyone', 'contacts', 'nobody')),
  expiresAt TEXT NOT NULL,
  createdAt TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
);

-- Status Views
CREATE TABLE IF NOT EXISTS status_views (
  statusId TEXT NOT NULL,
  viewerId TEXT NOT NULL,
  viewedAt TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (statusId, viewerId),
  FOREIGN KEY (statusId) REFERENCES statuses(id) ON DELETE CASCADE,
  FOREIGN KEY (viewerId) REFERENCES users(id) ON DELETE CASCADE
);

-- Calls
CREATE TABLE IF NOT EXISTS calls (
  id TEXT PRIMARY KEY,
  callerId TEXT NOT NULL,
  type TEXT NOT NULL CHECK(type IN ('voice', 'video')),
  isGroup INTEGER DEFAULT 0,
  chatId TEXT DEFAULT NULL,
  startedAt TEXT NOT NULL DEFAULT (datetime('now')),
  endedAt TEXT DEFAULT NULL,
  status TEXT DEFAULT 'initiated' CHECK(status IN ('initiated', 'ringing', 'ongoing', 'ended', 'missed', 'rejected')),
  FOREIGN KEY (callerId) REFERENCES users(id) ON DELETE CASCADE
);

-- Call Participants
CREATE TABLE IF NOT EXISTS call_participants (
  callId TEXT NOT NULL,
  userId TEXT NOT NULL,
  joinedAt TEXT DEFAULT NULL,
  leftAt TEXT DEFAULT NULL,
  PRIMARY KEY (callId, userId),
  FOREIGN KEY (callId) REFERENCES calls(id) ON DELETE CASCADE,
  FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
);

-- Blocked Users
CREATE TABLE IF NOT EXISTS blocked_users (
  blockerId TEXT NOT NULL,
  blockedId TEXT NOT NULL,
  blockedAt TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (blockerId, blockedId),
  FOREIGN KEY (blockerId) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (blockedId) REFERENCES users(id) ON DELETE CASCADE
);

-- Polls
CREATE TABLE IF NOT EXISTS polls (
  id TEXT PRIMARY KEY,
  chatId TEXT DEFAULT NULL,
  channelId TEXT DEFAULT NULL,
  question TEXT NOT NULL,
  createdBy TEXT NOT NULL,
  allowMultiple INTEGER DEFAULT 0,
  expiresAt TEXT DEFAULT NULL,
  createdAt TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (createdBy) REFERENCES users(id) ON DELETE CASCADE
);

-- Poll Options
CREATE TABLE IF NOT EXISTS poll_options (
  id TEXT PRIMARY KEY,
  pollId TEXT NOT NULL,
  text TEXT NOT NULL,
  FOREIGN KEY (pollId) REFERENCES polls(id) ON DELETE CASCADE
);

-- Poll Votes
CREATE TABLE IF NOT EXISTS poll_votes (
  optionId TEXT NOT NULL,
  userId TEXT NOT NULL,
  votedAt TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (optionId, userId),
  FOREIGN KEY (optionId) REFERENCES poll_options(id) ON DELETE CASCADE,
  FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
);

-- Notifications
CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL,
  type TEXT NOT NULL,
  title TEXT DEFAULT '',
  content TEXT DEFAULT '',
  referenceId TEXT DEFAULT NULL,
  isRead INTEGER DEFAULT 0,
  createdAt TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
);

-- Password Reset Tokens
CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL,
  token TEXT NOT NULL UNIQUE,
  expiresAt TEXT NOT NULL,
  used INTEGER DEFAULT 0,
  createdAt TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_messages_chatId ON messages(chatId);
CREATE INDEX IF NOT EXISTS idx_messages_senderId ON messages(senderId);
CREATE INDEX IF NOT EXISTS idx_messages_createdAt ON messages(createdAt);
CREATE INDEX IF NOT EXISTS idx_message_status_messageId ON message_status(messageId);
CREATE INDEX IF NOT EXISTS idx_chat_participants_userId ON chat_participants(userId);
CREATE INDEX IF NOT EXISTS idx_chat_participants_chatId ON chat_participants(chatId);
CREATE INDEX IF NOT EXISTS idx_statuses_userId ON statuses(userId);
CREATE INDEX IF NOT EXISTS idx_statuses_expiresAt ON statuses(expiresAt);
CREATE INDEX IF NOT EXISTS idx_notifications_userId ON notifications(userId);
CREATE INDEX IF NOT EXISTS idx_calls_callerId ON calls(callerId);
CREATE INDEX IF NOT EXISTS idx_group_members_userId ON group_members(userId);
CREATE INDEX IF NOT EXISTS idx_channel_followers_userId ON channel_followers(userId);
CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
