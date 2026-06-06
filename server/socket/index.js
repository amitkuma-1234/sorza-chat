const { Server } = require('socket.io');
const { authenticateSocket } = require('../middleware/auth');
const { setupChatHandlers } = require('./chat');
const { setupPresenceHandlers } = require('./presence');
const { setupCallHandlers } = require('./calls');
const { setupNotificationHandlers } = require('./notifications');

const onlineUsers = new Map();

function initializeSocket(server) {
  const io = new Server(server, {
    cors: { origin: '*', methods: ['GET', 'POST'] },
    pingTimeout: 60000,
    pingInterval: 25000
  });

  io.use(authenticateSocket);

  io.on('connection', (socket) => {
    const userId = socket.user.id;
    console.log(`[Socket] User connected: ${socket.user.fullName} (${userId})`);

    if (!onlineUsers.has(userId)) {
      onlineUsers.set(userId, new Set());
    }
    onlineUsers.get(userId).add(socket.id);

    socket.join(`user:${userId}`);

    try {
      const { getDb } = require('../database/db');
      const db = getDb();
      db.prepare("UPDATE users SET isOnline = 1, lastSeen = datetime('now') WHERE id = ?").run(userId);

      const chatIds = db.prepare('SELECT chatId FROM chat_participants WHERE userId = ?').all(userId);
      for (const { chatId } of chatIds) {
        socket.join(`chat:${chatId}`);
      }
    } catch (err) {
      console.error('[Socket] DB error on connect:', err);
    }

    socket.broadcast.emit('user:online', { userId, fullName: socket.user.fullName });

    setupChatHandlers(io, socket, onlineUsers);
    setupPresenceHandlers(io, socket, onlineUsers);
    setupCallHandlers(io, socket, onlineUsers);
    setupNotificationHandlers(io, socket);

    socket.on('disconnect', () => {
      console.log(`[Socket] User disconnected: ${socket.user.fullName}`);
      const sockets = onlineUsers.get(userId);
      if (sockets) {
        sockets.delete(socket.id);
        if (sockets.size === 0) {
          onlineUsers.delete(userId);
          try {
            const { getDb } = require('../database/db');
            const db = getDb();
            db.prepare("UPDATE users SET isOnline = 0, lastSeen = datetime('now') WHERE id = ?").run(userId);
          } catch (err) {
            console.error('[Socket] DB error on disconnect:', err);
          }
          socket.broadcast.emit('user:offline', { userId, lastSeen: new Date().toISOString() });
        }
      }
    });
  });

  return io;
}

module.exports = { initializeSocket, onlineUsers };
