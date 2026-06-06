function setupPresenceHandlers(io, socket, onlineUsers) {
  socket.on('typing:start', (data) => {
    const { chatId } = data;
    socket.to(`chat:${chatId}`).emit('user:typing', {
      chatId,
      userId: socket.user.id,
      fullName: socket.user.fullName
    });
  });

  socket.on('typing:stop', (data) => {
    const { chatId } = data;
    socket.to(`chat:${chatId}`).emit('user:stopTyping', {
      chatId,
      userId: socket.user.id
    });
  });

  socket.on('presence:check', (data) => {
    const { userIds } = data;
    if (!Array.isArray(userIds)) return;

    const statuses = {};
    for (const userId of userIds) {
      statuses[userId] = onlineUsers.has(userId);
    }
    socket.emit('presence:status', statuses);
  });
}

module.exports = { setupPresenceHandlers };
