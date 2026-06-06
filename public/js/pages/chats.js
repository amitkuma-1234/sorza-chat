window.Pages = window.Pages || {};

window.Pages.Chats = {
  activeChatId: null,
  unsubscribe: null,

  render() {
    return `
      <div class="app-layout" id="chats-layout">
        ${Header.renderNavRail()}
        
        ${Sidebar.render('Chats', `
          <button class="btn-icon" title="New Chat" onclick="window.Pages.Chats.showNewChatModal()">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
          </button>
        `, 'Search chats...', window.Pages.Chats.handleSearch.bind(window.Pages.Chats))}

        <div class="main-content" id="chat-main-area">
          ${this.renderWelcomeScreen()}
        </div>

        <div class="detail-panel" id="chat-detail-panel">
          <!-- Populated dynamically -->
        </div>
      </div>
    `;
  },

  renderWelcomeScreen() {
    return `
      <div class="welcome-screen">
        <div class="welcome-screen-icon">💬</div>
        <h2>Welcome to Sorza</h2>
        <p>Select a chat to start messaging or start a new conversation.</p>
        <button class="btn btn-primary" style="margin-top: var(--space-6);" onclick="window.Pages.Chats.showNewChatModal()">Start a New Chat</button>
      </div>
    `;
  },

  async init(params) {
    Header.updateActiveNav();
    
    // Subscribe to store updates
    this.unsubscribe = window.Store.subscribe((state, action, payload) => {
      if (action === 'chats_loaded' || action === 'chat_updated') {
        this.renderChatList();
      }
      
      if (action === 'messages_loaded' && payload.chatId === this.activeChatId) {
        this.renderMessages();
      }
      
      if (action === 'message_added' && payload.chatId === this.activeChatId) {
        this.appendMessage(payload.message);
      }
      
      if (action === 'message_updated' || action === 'message_deleted') {
        if (payload.chatId === this.activeChatId) {
          this.updateMessageInDOM(payload.messageId);
        }
      }
      
      if (action === 'presence_updated') {
        this.renderChatList(); // Update online indicators in list
        if (this.activeChatId && state.chats.find(c => c.id === this.activeChatId)?.otherUserId === payload.userId) {
          this.updateChatHeaderStatus();
        }
      }
    });

    // Handle incoming typing indicators
    window.SocketClient.on('user:typing', (data) => {
      if (data.chatId === this.activeChatId) {
        this.showTypingIndicator(data);
      }
    });
    
    window.SocketClient.on('user:stopTyping', (data) => {
      if (data.chatId === this.activeChatId) {
        this.hideTypingIndicator(data.userId);
      }
    });

    // Load initial data
    try {
      const { chats } = await window.API.chats.list();
      window.Store.setChats(chats);
      
      // If we have a chatId in URL params, load it
      if (params && params.id) {
        this.loadChat(params.id);
      } else if (window.innerWidth > 768 && chats.length > 0) {
        // Auto-load first chat on desktop
        // this.loadChat(chats[0].id);
      }
    } catch (err) {
      console.error('Failed to load chats:', err);
      Toast.show('Error', 'Failed to load your chats', 'error');
    }
  },

  destroy() {
    if (this.unsubscribe) this.unsubscribe();
    window.Store.set('activeChatId', null);
  },

  handleSearch(query) {
    if (!query) {
      this.renderChatList();
      return;
    }
    
    const lowerQuery = query.toLowerCase();
    const filtered = window.Store.state.chats.filter(c => 
      c.name.toLowerCase().includes(lowerQuery) || 
      (c.lastMessage && c.lastMessage.content && c.lastMessage.content.toLowerCase().includes(lowerQuery))
    );
    
    this.renderChatList(filtered);
  },

  renderChatList(chatsToRender = null) {
    const listEl = document.getElementById('sidebar-list');
    if (!listEl) return;

    const chats = chatsToRender || window.Store.state.chats;
    
    if (chats.length === 0) {
      listEl.innerHTML = Sidebar.renderEmpty('No chats yet. Start a new one!', '💭');
      return;
    }

    listEl.innerHTML = chats.map(chat => {
      const lastMsg = chat.lastMessage;
      let lastMsgText = '';
      if (lastMsg) {
        if (lastMsg.isDeleted) lastMsgText = '🚫 This message was deleted';
        else if (lastMsg.type === 'text') lastMsgText = lastMsg.content;
        else lastMsgText = `📷 ${lastMsg.type}`;
        
        if (lastMsg.senderId === window.Store.state.user?.id) {
          lastMsgText = `You: ${lastMsgText}`;
        }
      }

      const isActive = chat.id === this.activeChatId;
      const unreadBadge = chat.unreadCount > 0 
        ? `<div class="badge">${chat.unreadCount > 99 ? '99+' : chat.unreadCount}</div>` 
        : '';
        
      const time = lastMsg ? Format.relativeTime(lastMsg.createdAt) : '';
      
      // Determine online status based on chat type
      const isOnline = chat.type === 'direct' ? chat.isOnline : false;

      return `
        <button class="list-item ${isActive ? 'active' : ''}" onclick="window.Pages.Chats.loadChat('${chat.id}')">
          ${Avatar.render(chat.avatar, chat.name, 'avatar-md', chat.type === 'direct', isOnline)}
          <div class="list-item-content">
            <div class="list-item-title">
              ${DOM.escapeHTML(chat.name)}
              <span class="time">${time}</span>
            </div>
            <div class="list-item-subtitle">
              <span style="flex:1; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                ${DOM.escapeHTML(lastMsgText)}
              </span>
            </div>
          </div>
          ${unreadBadge ? `<div class="list-item-meta">${unreadBadge}</div>` : ''}
        </button>
      `;
    }).join('');
  },

  async loadChat(chatId) {
    const chat = window.Store.state.chats.find(c => c.id === chatId);
    if (!chat) return;

    this.activeChatId = chatId;
    window.Store.set('activeChatId', chatId);
    window.Store.markChatRead(chatId);
    
    // Update URL without full reload
    window.history.pushState({}, '', `/chats/${chatId}`);
    
    // Mobile view handling
    const layout = document.getElementById('chats-layout');
    if (layout && window.innerWidth <= 768) {
      layout.classList.add('view-main');
    }

    this.renderChatList(); // Update active state
    this.renderChatShell(chat);
    
    // Join socket room
    window.SocketClient.emit('chat:join', { chatId });

    try {
      // Show loading if we don't have messages
      if (!window.Store.state.messages[chatId]) {
        document.getElementById('message-list').innerHTML = `
          <div class="loading-state" style="height: 100%;">
            <div class="spinner"></div>
          </div>
        `;
      }
      
      const res = await window.API.chats.getMessages(chatId);
      window.Store.setMessages(chatId, res.messages.reverse()); // Backend returns DESC, we need ASC
      
      // Send read receipt
      window.SocketClient.emit('message:read', { chatId });
      
    } catch (err) {
      console.error('Failed to load messages:', err);
      document.getElementById('message-list').innerHTML = `
        <div class="empty-state">
          <div class="empty-state-text">Failed to load messages</div>
        </div>
      `;
    }
  },

  renderChatShell(chat) {
    const mainArea = document.getElementById('chat-main-area');
    const isOnline = chat.type === 'direct' ? chat.isOnline : false;
    let statusText = '';
    
    if (chat.type === 'direct') {
      statusText = isOnline ? 'Online' : (chat.lastSeen ? `Last seen ${Format.relativeTime(chat.lastSeen)}` : 'Offline');
    } else {
      statusText = `${chat.participantsCount || 0} participants`;
    }

    mainArea.innerHTML = `
      <div class="chat-header">
        <button class="mobile-back-btn" onclick="window.Pages.Chats.closeChatOnMobile()">
          <svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" stroke-width="2" fill="none"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
        </button>
        
        ${Avatar.render(chat.avatar, chat.name, 'avatar-sm', chat.type === 'direct', isOnline)}
        
        <div class="chat-header-info" onclick="window.Pages.Chats.toggleDetailPanel()">
          <div class="chat-header-name">${DOM.escapeHTML(chat.name)}</div>
          <div class="chat-header-status ${isOnline ? 'online' : ''}" id="chat-header-status">${statusText}</div>
        </div>
        
        <div class="chat-header-actions">
          <button class="btn-icon" title="Voice Call" onclick="window.CallUI.startCall('${chat.otherUserId}', '${DOM.escapeHTML(chat.name)}', '${chat.avatar}', 'voice', '${chat.id}', ${chat.type !== 'direct'})">
            <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>
          </button>
          <button class="btn-icon" title="Video Call" onclick="window.CallUI.startCall('${chat.otherUserId}', '${DOM.escapeHTML(chat.name)}', '${chat.avatar}', 'video', '${chat.id}', ${chat.type !== 'direct'})">
            <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><polygon points="23 7 16 12 23 17 23 7"></polygon><rect x="1" y="5" width="15" height="14" rx="2" ry="2"></rect></svg>
          </button>
          <button class="btn-icon" title="Search Messages" onclick="window.Pages.Chats.toggleSearch()">
            <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="2" fill="none"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
          </button>
        </div>
      </div>
      
      <div id="message-search-bar" style="display:none; padding: 12px; background: var(--bg-surface); border-bottom: 1px solid var(--border-primary);">
        <div class="search-box">
          <span class="search-icon">🔍</span>
          <input type="text" class="input" placeholder="Search in chat..." id="chat-search-input">
        </div>
      </div>
      
      <div class="message-list" id="message-list"></div>
      
      <div id="typing-indicators"></div>
      <div id="file-preview-area"></div>
      <div id="reply-preview-area"></div>
      
      <div class="compose-bar">
        <div class="compose-actions">
          <button class="btn-icon emoji-toggle-btn" title="Emoji" onclick="window.Pages.Chats.toggleEmojiPicker(this)">
            <svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" stroke-width="2" fill="none"><circle cx="12" cy="12" r="10"></circle><path d="M8 14s1.5 2 4 2 4-2 4-2"></path><line x1="9" y1="9" x2="9.01" y2="9"></line><line x1="15" y1="9" x2="15.01" y2="9"></line></svg>
          </button>
          <button class="btn-icon" title="Attach File" onclick="document.getElementById('file-upload-input').click()">
            <svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" stroke-width="2" fill="none"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"></path></svg>
          </button>
          <input type="file" id="file-upload-input" style="display:none" onchange="window.Pages.Chats.handleFileSelect(event)">
        </div>
        
        <div class="compose-input-wrap">
          <textarea class="compose-input" id="message-input" placeholder="Type a message..." rows="1"></textarea>
        </div>
        
        <button class="compose-send" id="send-btn" onclick="window.Pages.Chats.sendMessage()">
          <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="2" fill="none"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>
        </button>
      </div>
    `;

    // Setup input autosize and events
    const input = document.getElementById('message-input');
    input.addEventListener('input', function() {
      this.style.height = 'auto';
      this.style.height = (this.scrollHeight) + 'px';
      
      // Emit typing indicator
      window.Pages.Chats.emitTyping();
    });
    
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        this.sendMessage();
      }
    });

    // Setup chat search
    const searchInput = document.getElementById('chat-search-input');
    let searchTimeout;
    searchInput.addEventListener('input', (e) => {
      clearTimeout(searchTimeout);
      searchTimeout = setTimeout(() => this.searchMessages(e.target.value), 500);
    });

    // Populate detail panel background
    this.renderDetailPanel(chat);
  },

  updateChatHeaderStatus() {
    if (!this.activeChatId) return;
    const chat = window.Store.state.chats.find(c => c.id === this.activeChatId);
    if (!chat || chat.type !== 'direct') return;

    const statusEl = document.getElementById('chat-header-status');
    if (statusEl) {
      if (chat.isOnline) {
        statusEl.textContent = 'Online';
        statusEl.classList.add('online');
      } else {
        statusEl.textContent = chat.lastSeen ? `Last seen ${Format.relativeTime(chat.lastSeen)}` : 'Offline';
        statusEl.classList.remove('online');
      }
    }
  },

  closeChatOnMobile() {
    const layout = document.getElementById('chats-layout');
    if (layout) {
      layout.classList.remove('view-main');
    }
    // Update URL
    window.history.pushState({}, '', `/chats`);
  },

  renderMessages() {
    const listEl = document.getElementById('message-list');
    if (!listEl) return;

    const messages = window.Store.state.messages[this.activeChatId] || [];
    const currentUserId = window.Store.state.user?.id;
    
    if (messages.length === 0) {
      listEl.innerHTML = `
        <div class="empty-state" style="height: 100%;">
          <div class="empty-state-text">Say hello! 👋</div>
        </div>
      `;
      return;
    }

    let html = '';
    let lastDate = null;

    messages.forEach(msg => {
      const msgDate = new Date(msg.createdAt).toDateString();
      if (msgDate !== lastDate) {
        html += `
          <div class="message-date-divider">
            <span>${Format.date(msg.createdAt)}</span>
          </div>
        `;
        lastDate = msgDate;
      }
      
      html += ChatBubble.render(msg, currentUserId);
    });

    listEl.innerHTML = html;
    this.scrollToBottom();
  },

  appendMessage(message) {
    const listEl = document.getElementById('message-list');
    if (!listEl) return;
    
    // Simple append logic, a real app would check if date divider is needed
    const html = ChatBubble.render(message, window.Store.state.user?.id);
    listEl.insertAdjacentHTML('beforeend', html);
    
    // Auto scroll if user was already near bottom
    const isNearBottom = listEl.scrollHeight - listEl.scrollTop - listEl.clientHeight < 100;
    if (isNearBottom || message.senderId === window.Store.state.user?.id) {
      this.scrollToBottom();
    }
  },

  updateMessageInDOM(messageId) {
    const msgEl = document.getElementById(`msg-${messageId}`);
    if (!msgEl) return;
    
    const message = window.Store.state.messages[this.activeChatId]?.find(m => m.id === messageId);
    if (!message) return;
    
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = ChatBubble.render(message, window.Store.state.user?.id);
    
    msgEl.replaceWith(tempDiv.firstElementChild);
  },

  scrollToBottom() {
    const listEl = document.getElementById('message-list');
    if (listEl) {
      listEl.scrollTop = listEl.scrollHeight;
    }
  },

  // --- Compose Logic ---
  
  replyingTo: null,
  editingMessage: null,
  selectedFile: null,
  typingTimeout: null,

  emitTyping() {
    if (!this.activeChatId) return;
    
    window.SocketClient.emit('typing:start', { chatId: this.activeChatId });
    
    clearTimeout(this.typingTimeout);
    this.typingTimeout = setTimeout(() => {
      window.SocketClient.emit('typing:stop', { chatId: this.activeChatId });
    }, 2000);
  },

  showTypingIndicator(data) {
    const container = document.getElementById('typing-indicators');
    if (!container) return;
    
    const id = `typing-${data.userId}`;
    if (!document.getElementById(id)) {
      const el = DOM.create('div', 'typing-indicator');
      el.id = id;
      el.innerHTML = `
        <span>${DOM.escapeHTML(data.fullName)} is typing</span>
        <div class="typing-dots"><span></span><span></span><span></span></div>
      `;
      container.appendChild(el);
      this.scrollToBottom();
    }
  },

  hideTypingIndicator(userId) {
    const el = document.getElementById(`typing-${userId}`);
    if (el) el.remove();
  },

  toggleEmojiPicker(btn) {
    const input = document.getElementById('message-input');
    window.EmojiPicker.toggle(btn, input);
  },

  handleFileSelect(e) {
    const file = e.target.files[0];
    if (!file) return;
    
    if (file.size > 50 * 1024 * 1024) {
      Toast.show('Error', 'File size exceeds 50MB limit', 'error');
      return;
    }

    this.selectedFile = file;
    const area = document.getElementById('file-preview-area');
    area.innerHTML = '';
    area.appendChild(FilePreview.render(file, () => {
      this.selectedFile = null;
      area.innerHTML = '';
    }));
    
    document.getElementById('message-input').focus();
  },

  setReplyTo(message) {
    this.replyingTo = message;
    this.editingMessage = null;
    
    const area = document.getElementById('reply-preview-area');
    area.innerHTML = `
      <div class="reply-bar">
        <div class="reply-bar-content">
          <div class="reply-bar-name">Replying to ${DOM.escapeHTML(message.senderName)}</div>
          <div class="reply-bar-text">${DOM.escapeHTML(message.type === 'text' ? message.content : 'Media message')}</div>
        </div>
        <button class="btn-icon" onclick="window.Pages.Chats.clearReply()">✖</button>
      </div>
    `;
    
    document.getElementById('message-input').focus();
  },

  setEditMessage(message) {
    this.editingMessage = message;
    this.replyingTo = null;
    
    const input = document.getElementById('message-input');
    input.value = message.content;
    
    const area = document.getElementById('reply-preview-area');
    area.innerHTML = `
      <div class="reply-bar">
        <div class="reply-bar-content">
          <div class="reply-bar-name">Editing Message</div>
        </div>
        <button class="btn-icon" onclick="window.Pages.Chats.clearReply()">✖</button>
      </div>
    `;
    
    input.focus();
  },

  clearReply() {
    this.replyingTo = null;
    this.editingMessage = null;
    document.getElementById('reply-preview-area').innerHTML = '';
    const input = document.getElementById('message-input');
    if (this.editingMessage) input.value = '';
  },

  async sendMessage() {
    if (!this.activeChatId) return;

    const input = document.getElementById('message-input');
    const content = input.value.trim();
    const sendBtn = document.getElementById('send-btn');
    
    if (!content && !this.selectedFile) return;

    // Handle Edit
    if (this.editingMessage) {
      if (content !== this.editingMessage.content) {
        try {
          await window.API.chats.editMessage(this.editingMessage.id, content);
          window.SocketClient.emit('message:edit', { 
            messageId: this.editingMessage.id, 
            content 
          });
        } catch (err) {
          Toast.show('Error', 'Failed to edit message', 'error');
        }
      }
      this.clearReply();
      return;
    }

    sendBtn.disabled = true;

    try {
      let mediaUrl, mediaName, mediaSize, msgType = 'text';

      // Upload file if selected
      if (this.selectedFile) {
        const uploadRes = await window.API.upload.file(this.selectedFile);
        mediaUrl = uploadRes.url;
        mediaName = uploadRes.name;
        mediaSize = uploadRes.size;
        msgType = uploadRes.type;
      }

      const payload = {
        chatId: this.activeChatId,
        type: msgType,
        content: content,
        mediaUrl, mediaName, mediaSize,
        replyToId: this.replyingTo ? this.replyingTo.id : null
      };

      // Send via socket
      window.SocketClient.emit('message:send', payload);
      
      // Clear UI
      input.value = '';
      input.style.height = 'auto';
      this.clearReply();
      if (this.selectedFile) {
        this.selectedFile = null;
        document.getElementById('file-preview-area').innerHTML = '';
      }
      
      window.SocketClient.emit('typing:stop', { chatId: this.activeChatId });

    } catch (err) {
      console.error('Send error:', err);
      Toast.show('Error', 'Failed to send message', 'error');
    } finally {
      sendBtn.disabled = false;
      input.focus();
    }
  },

  // --- Detail Panel ---
  
  toggleDetailPanel() {
    const panel = document.getElementById('chat-detail-panel');
    if (panel) {
      panel.classList.toggle('active');
    }
  },

  renderDetailPanel(chat) {
    const panel = document.getElementById('chat-detail-panel');
    if (!panel) return;

    let content = '';

    if (chat.type === 'direct') {
      content = `
        <div class="detail-panel-header">
          <button class="btn-icon" onclick="window.Pages.Chats.toggleDetailPanel()">✖</button>
          <h3>Contact Info</h3>
        </div>
        <div class="detail-panel-body" style="text-align: center;">
          <div style="display: flex; justify-content: center; margin-bottom: var(--space-4);">
            ${Avatar.render(chat.avatar, chat.name, 'avatar-xl')}
          </div>
          <h2 style="font-size: var(--font-xl); margin-bottom: 4px;">${DOM.escapeHTML(chat.name)}</h2>
          <p style="color: var(--text-tertiary); margin-bottom: var(--space-6);">@${DOM.escapeHTML(chat.username || '')}</p>
          
          <div class="card" style="text-align: left; margin-bottom: var(--space-4);">
            <div style="font-size: var(--font-sm); color: var(--text-tertiary); margin-bottom: var(--space-2);">Bio</div>
            <div>${DOM.escapeHTML(chat.bio || 'Hey there! I am using Sorza.')}</div>
          </div>
          
          <button class="btn btn-danger" style="width: 100%;" onclick="window.Pages.Chats.blockUser('${chat.otherUserId}')">
            Block User
          </button>
        </div>
      `;
    } else {
      content = `
        <div class="detail-panel-header">
          <button class="btn-icon" onclick="window.Pages.Chats.toggleDetailPanel()">✖</button>
          <h3>Group Info</h3>
        </div>
        <div class="detail-panel-body">
           <div style="display: flex; justify-content: center; margin-bottom: var(--space-4);">
            ${Avatar.render(chat.avatar, chat.name, 'avatar-xl')}
          </div>
          <h2 style="font-size: var(--font-xl); text-align: center; margin-bottom: var(--space-4);">${DOM.escapeHTML(chat.name)}</h2>
          
          <div class="section-title" style="margin-bottom: var(--space-2);">Participants</div>
          <div id="group-participants-list">
            <div class="spinner spinner-sm"></div>
          </div>
        </div>
      `;
      
      // Load participants async
      window.API.chats.getParticipants(chat.id).then(res => {
        const listEl = document.getElementById('group-participants-list');
        if (listEl) {
          listEl.innerHTML = res.participants.map(p => `
            <div class="member-item">
              ${Avatar.render(p.avatar, p.fullName, 'avatar-sm')}
              <div class="member-info">
                <div class="member-name">${DOM.escapeHTML(p.fullName)}</div>
              </div>
            </div>
          `).join('');
        }
      });
    }

    panel.innerHTML = content;
  },

  async blockUser(userId) {
    if(confirm('Are you sure you want to block this user?')) {
      try {
        await window.API.users.block(userId);
        Toast.show('Success', 'User blocked');
        window.Router.navigate('/chats');
      } catch (e) {
        Toast.show('Error', e.message, 'error');
      }
    }
  },

  // --- Modals ---

  showNewChatModal() {
    Modal.show({
      title: 'New Chat',
      bodyHtml: `
        <div class="input-group" style="margin-bottom: var(--space-4);">
          <label style="color: var(--text-secondary); font-size: var(--font-sm); margin-bottom: 6px; display: block;">Enter the email address of the person you want to chat with</label>
          <input type="email" id="user-search-input" class="input" placeholder="Enter email address...">
        </div>
        <button class="btn btn-primary" id="email-search-btn" style="width: 100%; margin-bottom: var(--space-4);">Search</button>
        <div id="user-search-results" style="max-height: 300px; overflow-y: auto;">
          <div class="empty-state-text">Enter an email to find a user</div>
        </div>
      `,
      buttons: [
        { text: 'Cancel', className: 'btn-ghost' }
      ]
    });

    const input = document.getElementById('user-search-input');
    const results = document.getElementById('user-search-results');
    const searchBtn = document.getElementById('email-search-btn');

    const doSearch = async () => {
      const email = input.value.trim();
      
      if (!email) {
        results.innerHTML = '<div class="empty-state-text">Enter an email to find a user</div>';
        return;
      }

      if (!email.includes('@')) {
        results.innerHTML = '<div class="empty-state-text" style="color: var(--danger);">Please enter a valid email address</div>';
        return;
      }
      
      results.innerHTML = '<div style="display:flex; justify-content:center; padding: 20px;"><div class="spinner"></div></div>';
      
      try {
        const res = await window.API.get(`/users/search-email?email=${encodeURIComponent(email)}`);
        if (res.users.length === 0) {
          results.innerHTML = '<div class="empty-state-text">No user found with this email</div>';
          return;
        }
        
        results.innerHTML = res.users.map(u => `
          <div class="list-item" style="border: 1px solid var(--border-primary); margin-bottom: 8px; border-radius: var(--radius-md); cursor: pointer;" onclick="window.Pages.Chats.startChatWith('${u.id}')">
            ${Avatar.render(u.avatar, u.fullName, 'avatar-md')}
            <div class="list-item-content">
              <div class="list-item-title">${DOM.escapeHTML(u.fullName)}</div>
              <div class="list-item-subtitle">@${DOM.escapeHTML(u.username)} · ${DOM.escapeHTML(u.email)}</div>
            </div>
            <div style="margin-left: auto; padding-left: 8px;">
              <span class="btn btn-primary" style="font-size: var(--font-sm); padding: 6px 16px;">Chat</span>
            </div>
          </div>
        `).join('');
      } catch (err) {
        results.innerHTML = '<div class="empty-state-text" style="color: var(--danger);">Error searching for user</div>';
      }
    };

    searchBtn.addEventListener('click', doSearch);
    
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        doSearch();
      }
    });
    
    setTimeout(() => input.focus(), 100);
  },

  async startChatWith(userId) {
    try {
      const res = await window.API.chats.create(userId);
      Modal.closeAll();
      
      const chatId = res.chatId || res.chat?.id;
      
      // If it's a new chat, add it to the store
      if (res.chat && !res.existing) {
        window.Store.addOrUpdateChat(res.chat);
      }
      
      // Refresh chat list to make sure we have the latest
      try {
        const listRes = await window.API.chats.list();
        window.Store.setChats(listRes.chats);
      } catch (e) {
        console.error('Failed to refresh chats:', e);
      }
      
      if (chatId) {
        this.loadChat(chatId);
      }
    } catch (err) {
      Toast.show('Error', err.message, 'error');
    }
  },
  
  toggleSearch() {
    const searchBar = document.getElementById('message-search-bar');
    if(searchBar) {
      DOM.toggle(searchBar);
      if(searchBar.style.display !== 'none') {
        document.getElementById('chat-search-input').focus();
      }
    }
  },
  
  async searchMessages(query) {
    if(!query || !this.activeChatId) {
      this.renderMessages(); // reset
      return;
    }
    
    try {
      const res = await window.API.chats.search(this.activeChatId, query);
      
      const listEl = document.getElementById('message-list');
      if (res.messages.length === 0) {
        listEl.innerHTML = `<div class="empty-state"><div class="empty-state-text">No messages found</div></div>`;
        return;
      }
      
      listEl.innerHTML = res.messages.map(msg => ChatBubble.render(msg, window.Store.state.user?.id)).join('');
      
    } catch (e) {
      console.error('Search error', e);
    }
  }
};
