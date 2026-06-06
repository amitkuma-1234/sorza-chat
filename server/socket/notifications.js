const { getDb } = require('../database/db');
const { generateId } = require('../utils/helpers');

function setupNotificationHandlers(io, socket) {
  socket.on('notification:read', (data) => {
    try {
      const { notificationId } = data;
      const db = getDb();
      if (notificationId === 'all') {
        db.prepare('UPDATE notifications SET isRead = 1 WHERE userId = ?').run(socket.user.id);
      } else {
        db.prepare('UPDATE notifications SET isRead = 1 WHERE id = ? AND userId = ?').run(notificationId, socket.user.id);
      }
    } catch (err) {
      console.error('[Socket Notifications] Read error:', err);
    }
  });

  socket.on('notifications:get', () => {
    try {
      const db = getDb();
      const notifications = db.prepare(`
        SELECT * FROM notifications WHERE userId = ?
        ORDER BY createdAt DESC LIMIT 50
      `).all(socket.user.id);
      socket.emit('notifications:list', notifications);
    } catch (err) {
      console.error('[Socket Notifications] Get error:', err);
    }
  });
}

function sendNotification(io, userId, notification) {
  try {
    const db = getDb();
    const id = generateId();
    db.prepare(`
      INSERT INTO notifications (id, userId, type, title, content, referenceId, createdAt)
      VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
    `).run(id, userId, notification.type, notification.title || '', notification.content || '', notification.referenceId || null);

    io.to(`user:${userId}`).emit('notification:new', { id, ...notification, isRead: 0 });
  } catch (err) {
    console.error('[Notifications] Send error:', err);
  }
}

module.exports = { setupNotificationHandlers, sendNotification };
