const express = require('express');
const http = require('http');
const path = require('path');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const config = require('./config');
const { getDb } = require('./database/db');
const { initializeSocket } = require('./socket/index');
const { generalLimiter } = require('./middleware/rateLimiter');
const { sanitizeInput } = require('./middleware/sanitize');

const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const chatRoutes = require('./routes/chats');
const groupRoutes = require('./routes/groups');
const channelRoutes = require('./routes/channels');
const communityRoutes = require('./routes/communities');
const statusRoutes = require('./routes/status');
const callRoutes = require('./routes/calls');
const uploadRoutes = require('./routes/uploads');

const app = express();
const server = http.createServer(app);

app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false
}));
app.use(cors({ origin: '*', credentials: true }));
app.use(cookieParser());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(express.static(path.join(__dirname, '..', 'public')));
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

app.use(generalLimiter);
app.use(sanitizeInput);

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/chats', chatRoutes);
app.use('/api/groups', groupRoutes);
app.use('/api/channels', channelRoutes);
app.use('/api/communities', communityRoutes);
app.use('/api/status', statusRoutes);
app.use('/api/calls', callRoutes);
app.use('/api/upload', uploadRoutes);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

app.use((err, req, res, next) => {
  console.error('[Server Error]', err);
  res.status(500).json({ error: 'Internal server error' });
});

getDb();

const io = initializeSocket(server);
app.set('io', io);

setInterval(() => {
  try {
    const db = getDb();
    const result = db.prepare("DELETE FROM statuses WHERE expiresAt <= datetime('now')").run();
    if (result.changes > 0) {
      console.log(`[Cleanup] Removed ${result.changes} expired statuses`);
    }
  } catch (err) {
    console.error('[Cleanup] Error:', err);
  }
}, 60000);

server.listen(config.port, () => {
  console.log(`
  ╔═══════════════════════════════════════════╗
  ║                                           ║
  ║         🚀 SORZA SERVER RUNNING           ║
  ║                                           ║
  ║    http://localhost:${config.port}                 ║
  ║                                           ║
  ╚═══════════════════════════════════════════╝
  `);
});

module.exports = { app, server };
