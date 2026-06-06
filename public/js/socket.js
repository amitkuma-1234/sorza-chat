window.SocketClient = {
  socket: null,
  connected: false,
  eventHandlers: {},

  init() {
    if (this.socket) {
      this.socket.disconnect();
    }

    const token = window.Auth.token;
    if (!token) return;

    this.socket = io({
      auth: { token },
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
      timeout: 20000
    });

    this.setupListeners();
  },

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
      this.connected = false;
    }
  },

  setupListeners() {
    if (!this.socket) return;

    this.socket.on('connect', () => {
      console.log('Socket connected');
      this.connected = true;
      
      // Request initial status for all chat participants
      const chatUsers = new Set();
      window.Store.state.chats.forEach(chat => {
        if (chat.type === 'direct' && chat.otherUserId) {
          chatUsers.add(chat.otherUserId);
        }
      });
      
      if (chatUsers.size > 0) {
        this.emit('presence:check', { userIds: Array.from(chatUsers) });
      }
      
      // Get unread notifications
      this.emit('notifications:get');
    });

    this.socket.on('disconnect', () => {
      console.log('Socket disconnected');
      this.connected = false;
    });

    this.socket.on('error', (err) => {
      console.error('Socket error:', err);
      if (err.message === 'Authentication required' || err.message === 'Invalid token') {
        window.Auth.logout(false);
      }
    });

    // --- Presence Events ---
    this.socket.on('user:online', (data) => {
      this.updateUserPresence(data.userId, true);
    });

    this.socket.on('user:offline', (data) => {
      this.updateUserPresence(data.userId, false, data.lastSeen);
    });

    this.socket.on('presence:status', (statuses) => {
      for (const [userId, isOnline] of Object.entries(statuses)) {
        this.updateUserPresence(userId, isOnline);
      }
    });

    this.socket.on('user:typing', (data) => {
      const { chatId, userId, fullName } = data;
      this.triggerEvent('user:typing', { chatId, userId, fullName });
    });

    this.socket.on('user:stopTyping', (data) => {
      const { chatId, userId } = data;
      this.triggerEvent('user:stopTyping', { chatId, userId });
    });

    // --- Chat Events ---
    this.socket.on('message:new', (message) => {
      window.Store.addMessage(message.chatId, message);
      
      // Only show toast if we're not actively in this chat
      if (window.Store.state.activeChatId !== message.chatId && message.senderId !== window.Store.state.user?.id) {
        const chat = window.Store.state.chats.find(c => c.id === message.chatId);
        const title = chat?.type === 'group' ? `${chat.name} (${message.senderName})` : message.senderName;
        
        // Play notification sound
        this.playNotificationSound();
        
        window.Toast.show(title, message.type === 'text' ? message.content : `Sent a ${message.type}`, 'info', {
          onClick: () => {
            window.Router.navigate(`/chats/${message.chatId}`);
          }
        });
      } else if (window.Store.state.activeChatId === message.chatId && message.senderId !== window.Store.state.user?.id) {
        // Send read receipt if we're in the chat
        this.emit('message:read', { chatId: message.chatId });
      }
    });

    this.socket.on('message:delivered', (data) => {
      const { chatId, messageId, userId } = data;
      if (window.Store.state.messages[chatId]) {
        const messages = window.Store.state.messages[chatId];
        const msg = messages.find(m => m.id === messageId);
        if (msg && msg.statuses) {
          const status = msg.statuses.find(s => s.userId === userId);
          if (status && status.status !== 'read') {
            status.status = 'delivered';
            window.Store.notify('message_updated', { chatId, messageId, message: msg });
          }
        }
      }
    });

    this.socket.on('messages:read', (data) => {
      const { chatId, userId } = data;
      if (window.Store.state.messages[chatId]) {
        let changed = false;
        window.Store.state.messages[chatId].forEach(msg => {
          if (msg.senderId === window.Store.state.user?.id && msg.statuses) {
            const status = msg.statuses.find(s => s.userId === userId);
            if (status && status.status !== 'read') {
              status.status = 'read';
              changed = true;
            }
          }
        });
        
        if (changed) {
          window.Store.notify('messages_read_receipts', { chatId, userId });
        }
      }
    });

    this.socket.on('message:edited', (data) => {
      const { chatId, messageId, content } = data;
      window.Store.updateMessage(chatId, messageId, { content, isEdited: 1 });
    });

    this.socket.on('message:deleted', (data) => {
      const { chatId, messageId } = data;
      window.Store.removeMessage(chatId, messageId);
    });

    this.socket.on('message:reacted', (data) => {
      const { chatId, messageId, reactions } = data;
      window.Store.updateMessage(chatId, messageId, { reactions });
    });

    // --- Call Events ---
    this.socket.on('call:incoming', (data) => {
      this.playCallSound();
      window.CallUI.handleIncomingCall(data);
    });

    this.socket.on('call:initiated', (data) => {
      // Caller receives confirmation
    });

    this.socket.on('call:accepted', (data) => {
      this.stopCallSound();
      window.CallUI.handleCallAccepted(data);
    });

    this.socket.on('call:rejected', (data) => {
      this.stopCallSound();
      window.CallUI.handleCallRejected(data);
    });

    this.socket.on('call:ended', (data) => {
      this.stopCallSound();
      window.CallUI.handleCallEnded(data);
    });

    // WebRTC Signaling
    this.socket.on('call:offer', (data) => window.CallUI.handleOffer(data));
    this.socket.on('call:answer', (data) => window.CallUI.handleAnswer(data));
    this.socket.on('call:ice-candidate', (data) => window.CallUI.handleIceCandidate(data));

    // --- Notification Events ---
    this.socket.on('notification:new', (notification) => {
      window.Toast.show(notification.title || 'New Notification', notification.content, 'info');
      this.triggerEvent('notification:new', notification);
    });

    this.socket.on('notifications:list', (notifications) => {
      this.triggerEvent('notifications:list', notifications);
    });
  },

  updateUserPresence(userId, isOnline, lastSeen = null) {
    let changed = false;
    
    // Update in chats list
    window.Store.state.chats.forEach(chat => {
      if (chat.type === 'direct' && chat.otherUserId === userId) {
        if (chat.isOnline !== isOnline) {
          chat.isOnline = isOnline;
          changed = true;
        }
      }
    });
    
    if (changed) {
      window.Store.notify('presence_updated', { userId, isOnline, lastSeen });
    }
  },

  emit(event, data) {
    if (this.socket && this.connected) {
      this.socket.emit(event, data);
    }
  },

  on(event, callback) {
    if (!this.eventHandlers[event]) {
      this.eventHandlers[event] = [];
    }
    this.eventHandlers[event].push(callback);
    
    return () => {
      this.eventHandlers[event] = this.eventHandlers[event].filter(cb => cb !== callback);
    };
  },

  triggerEvent(event, data) {
    if (this.eventHandlers[event]) {
      this.eventHandlers[event].forEach(cb => cb(data));
    }
  },
  
  // Audio helpers
  audioContext: null,
  activeAudio: null,
  
  playNotificationSound() {
    // A simple synth beep to avoid needing external audio files
    try {
      if (!this.audioContext) {
        this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
      }
      
      const osc = this.audioContext.createOscillator();
      const gainNode = this.audioContext.createGain();
      
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, this.audioContext.currentTime); // A5
      osc.frequency.exponentialRampToValueAtTime(440, this.audioContext.currentTime + 0.1);
      
      gainNode.gain.setValueAtTime(0, this.audioContext.currentTime);
      gainNode.gain.linearRampToValueAtTime(0.1, this.audioContext.currentTime + 0.01);
      gainNode.gain.exponentialRampToValueAtTime(0.001, this.audioContext.currentTime + 0.3);
      
      osc.connect(gainNode);
      gainNode.connect(this.audioContext.destination);
      
      osc.start();
      osc.stop(this.audioContext.currentTime + 0.3);
    } catch (e) {
      // Ignore if audio context not allowed
    }
  },
  
  playCallSound() {
    // Simple repeating ring
    try {
      if (!this.audioContext) {
        this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
      }
      
      // Clear any existing
      this.stopCallSound();
      
      this.activeAudio = setInterval(() => {
        const osc = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();
        
        osc.type = 'square';
        osc.frequency.setValueAtTime(440, this.audioContext.currentTime);
        osc.frequency.setValueAtTime(480, this.audioContext.currentTime + 0.1);
        
        gainNode.gain.setValueAtTime(0.05, this.audioContext.currentTime);
        gainNode.gain.linearRampToValueAtTime(0, this.audioContext.currentTime + 0.5);
        
        osc.connect(gainNode);
        gainNode.connect(this.audioContext.destination);
        
        osc.start();
        osc.stop(this.audioContext.currentTime + 0.5);
      }, 2000);
      
    } catch (e) {
      // Ignore
    }
  },
  
  stopCallSound() {
    if (this.activeAudio) {
      clearInterval(this.activeAudio);
      this.activeAudio = null;
    }
  }
};
