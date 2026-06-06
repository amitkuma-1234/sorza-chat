const { getDb } = require('../database/db');
const { generateId, getISOTimestamp } = require('../utils/helpers');

function setupCallHandlers(io, socket, onlineUsers) {
  socket.on('call:initiate', (data) => {
    try {
      const { callId, targetUserIds, type, chatId, isGroup = false } = data;
      const db = getDb();
      
      db.prepare("UPDATE calls SET status = 'ringing' WHERE id = ?").run(callId);

      for (const targetId of targetUserIds) {

        io.to(`user:${targetId}`).emit('call:incoming', {
          callId,
          callerId: socket.user.id,
          callerName: socket.user.fullName,
          callerAvatar: socket.user.avatar,
          type,
          isGroup,
          chatId
        });
      }

      socket.emit('call:initiated', { callId, type, isGroup });
    } catch (err) {
      console.error('[Socket Calls] Initiate error:', err);
      socket.emit('error', { message: 'Failed to initiate call' });
    }
  });

  socket.on('call:accept', (data) => {
    try {
      const { callId } = data;
      const db = getDb();
      const now = getISOTimestamp();

      db.prepare("UPDATE calls SET status = 'ongoing' WHERE id = ?").run(callId);
      db.prepare('UPDATE call_participants SET joinedAt = ? WHERE callId = ? AND userId = ?').run(now, callId, socket.user.id);

      const call = db.prepare('SELECT * FROM calls WHERE id = ?').get(callId);
      io.to(`user:${call.callerId}`).emit('call:accepted', {
        callId,
        userId: socket.user.id,
        userName: socket.user.fullName
      });
    } catch (err) {
      console.error('[Socket Calls] Accept error:', err);
    }
  });

  socket.on('call:reject', (data) => {
    try {
      const { callId } = data;
      const db = getDb();
      const now = getISOTimestamp();

      db.prepare("UPDATE calls SET status = 'rejected', endedAt = ? WHERE id = ?").run(now, callId);

      const call = db.prepare('SELECT * FROM calls WHERE id = ?').get(callId);
      io.to(`user:${call.callerId}`).emit('call:rejected', {
        callId,
        userId: socket.user.id
      });
    } catch (err) {
      console.error('[Socket Calls] Reject error:', err);
    }
  });

  socket.on('call:end', (data) => {
    try {
      const { callId } = data;
      const db = getDb();
      const now = getISOTimestamp();

      db.prepare("UPDATE calls SET status = 'ended', endedAt = ? WHERE id = ?").run(now, callId);

      const participants = db.prepare('SELECT userId FROM call_participants WHERE callId = ?').all(callId);
      const call = db.prepare('SELECT * FROM calls WHERE id = ?').get(callId);

      for (const p of participants) {
        io.to(`user:${p.userId}`).emit('call:ended', { callId });
      }
      io.to(`user:${call.callerId}`).emit('call:ended', { callId });
    } catch (err) {
      console.error('[Socket Calls] End error:', err);
    }
  });

  socket.on('call:offer', (data) => {
    const { callId, targetUserId, offer } = data;
    io.to(`user:${targetUserId}`).emit('call:offer', {
      callId,
      userId: socket.user.id,
      offer
    });
  });

  socket.on('call:answer', (data) => {
    const { callId, targetUserId, answer } = data;
    io.to(`user:${targetUserId}`).emit('call:answer', {
      callId,
      userId: socket.user.id,
      answer
    });
  });

  socket.on('call:ice-candidate', (data) => {
    const { callId, targetUserId, candidate } = data;
    io.to(`user:${targetUserId}`).emit('call:ice-candidate', {
      callId,
      userId: socket.user.id,
      candidate
    });
  });
}

module.exports = { setupCallHandlers };
