window.Store = {
  state: {
    user: null,
    settings: {
      theme: 'dark',
      lastSeenPrivacy: 'everyone',
      readReceipts: 1,
      profileVisibility: 'everyone'
    },
    chats: [],
    activeChatId: null,
    messages: {}, // chatId -> message list
    statuses: [],
    calls: [],
    communities: [],
    channels: [],
    blockedUsers: [],
    unreadTotal: 0
  },

  listeners: [],

  subscribe(listener) {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  },

  notify(action, payload) {
    this.listeners.forEach(listener => {
      try {
        listener(this.state, action, payload);
      } catch (err) {
        console.error('Store listener error:', err);
      }
    });
  },

  set(key, value) {
    this.state[key] = value;
    this.notify(`set_${key}`, value);
    
    if (key === 'settings' && value.theme) {
      document.documentElement.setAttribute('data-theme', value.theme);
    }
  },

  updateUser(updates) {
    this.state.user = { ...this.state.user, ...updates };
    this.notify('user_updated', this.state.user);
  },

  setChats(chats) {
    this.state.chats = chats;
    this.updateUnreadTotal();
    this.notify('chats_loaded', chats);
  },

  addOrUpdateChat(chat) {
    const index = this.state.chats.findIndex(c => c.id === chat.id);
    if (index >= 0) {
      this.state.chats[index] = { ...this.state.chats[index], ...chat };
    } else {
      this.state.chats.unshift(chat);
    }
    
    // Sort by updatedAt
    this.state.chats.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
    
    this.updateUnreadTotal();
    this.notify('chat_updated', chat);
  },

  setMessages(chatId, messages) {
    this.state.messages[chatId] = messages;
    this.notify('messages_loaded', { chatId, messages });
  },

  addMessage(chatId, message) {
    if (!this.state.messages[chatId]) {
      this.state.messages[chatId] = [];
    }
    
    // Check if message already exists
    const exists = this.state.messages[chatId].some(m => m.id === message.id);
    if (!exists) {
      this.state.messages[chatId].push(message);
      
      // Update chat last message
      const chat = this.state.chats.find(c => c.id === chatId);
      if (chat) {
        chat.lastMessage = message;
        chat.updatedAt = message.createdAt;
        
        // Update unread count if we're not actively looking at this chat and we didn't send it
        if (this.state.activeChatId !== chatId && message.senderId !== this.state.user?.id) {
          chat.unreadCount = (chat.unreadCount || 0) + 1;
        }
        
        this.addOrUpdateChat(chat);
      }
      
      this.notify('message_added', { chatId, message });
    }
  },

  updateMessage(chatId, messageId, updates) {
    if (!this.state.messages[chatId]) return;
    
    const msgIndex = this.state.messages[chatId].findIndex(m => m.id === messageId);
    if (msgIndex >= 0) {
      this.state.messages[chatId][msgIndex] = { ...this.state.messages[chatId][msgIndex], ...updates };
      this.notify('message_updated', { chatId, messageId, message: this.state.messages[chatId][msgIndex] });
    }
  },

  removeMessage(chatId, messageId) {
    if (!this.state.messages[chatId]) return;
    
    const msgIndex = this.state.messages[chatId].findIndex(m => m.id === messageId);
    if (msgIndex >= 0) {
      // Don't actually remove, just mark as deleted for the UI to update
      this.state.messages[chatId][msgIndex].isDeleted = 1;
      this.state.messages[chatId][msgIndex].content = '';
      this.state.messages[chatId][msgIndex].mediaUrl = null;
      this.notify('message_deleted', { chatId, messageId });
      
      // Update chat last message if needed
      const chat = this.state.chats.find(c => c.id === chatId);
      if (chat && chat.lastMessage && chat.lastMessage.id === messageId) {
        chat.lastMessage.isDeleted = 1;
        chat.lastMessage.content = '';
        this.notify('chat_updated', chat);
      }
    }
  },

  markChatRead(chatId) {
    const chat = this.state.chats.find(c => c.id === chatId);
    if (chat && chat.unreadCount > 0) {
      chat.unreadCount = 0;
      this.updateUnreadTotal();
      this.notify('chat_read', { chatId });
    }
  },

  updateUnreadTotal() {
    this.state.unreadTotal = this.state.chats.reduce((total, chat) => total + (chat.unreadCount || 0), 0);
    this.notify('unread_updated', this.state.unreadTotal);
    
    // Update badge in DOM if it exists
    const badge = DOM.get('.nav-item[data-path="/chats"] .nav-badge');
    if (badge) {
      if (this.state.unreadTotal > 0) {
        badge.textContent = this.state.unreadTotal > 99 ? '99+' : this.state.unreadTotal;
        DOM.show(badge);
      } else {
        DOM.hide(badge);
      }
    }
  },

  clear() {
    this.state = {
      user: null,
      settings: {
        theme: 'dark',
        lastSeenPrivacy: 'everyone',
        readReceipts: 1,
        profileVisibility: 'everyone'
      },
      chats: [],
      activeChatId: null,
      messages: {},
      statuses: [],
      calls: [],
      communities: [],
      channels: [],
      blockedUsers: [],
      unreadTotal: 0
    };
    this.notify('store_cleared', null);
  }
};
