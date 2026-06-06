window.ChatBubble = {
  render(message, currentUserId) {
    const isSent = message.senderId === currentUserId;
    const isSystem = message.type === 'system';
    
    if (isSystem) {
      return `
        <div class="message-wrapper system" id="msg-${message.id}">
          <div class="message-bubble">
            <div class="message-text">${DOM.escapeHTML(message.content)}</div>
          </div>
        </div>
      `;
    }

    const wrapperClass = `message-wrapper ${isSent ? 'sent' : 'received'}`;
    let contentHtml = '';

    // Reply Preview
    if (message.replyTo) {
      contentHtml += `
        <div class="message-reply-preview" onclick="document.getElementById('msg-${message.replyTo.id}')?.scrollIntoView({behavior: 'smooth'})">
          <div class="reply-name">${DOM.escapeHTML(message.replyTo.senderName)}</div>
          <div class="reply-text">${
            message.replyTo.type === 'text' 
              ? DOM.escapeHTML(message.replyTo.content) 
              : `📷 ${DOM.escapeHTML(message.replyTo.mediaName || 'Media')}`
          }</div>
        </div>
      `;
    }

    // Forwarded Indicator
    if (message.forwardedFromId) {
      contentHtml += `<div class="message-forwarded"><span>↪️</span> Forwarded</div>`;
    }

    // Media
    if (message.mediaUrl) {
      const url = message.mediaUrl;
      const type = message.type; // image, video, audio, document
      
      contentHtml += `<div class="message-media">`;
      if (type === 'image') {
        contentHtml += `<img src="${url}" alt="Image" onclick="window.ChatBubble.openMedia('${url}', 'image')">`;
      } else if (type === 'video') {
        contentHtml += `<video src="${url}" controls preload="metadata"></video>`;
      } else if (type === 'audio') {
        contentHtml += `<audio src="${url}" controls></audio>`;
      } else {
        contentHtml += `
          <div class="message-media-doc" onclick="window.open('${url}', '_blank')">
            <div class="message-media-doc-icon">📄</div>
            <div class="message-media-doc-info">
              <div class="message-media-doc-name">${DOM.escapeHTML(message.mediaName || 'Document')}</div>
              <div class="message-media-doc-size">${Format.fileSize(message.mediaSize)}</div>
            </div>
          </div>
        `;
      }
      contentHtml += `</div>`;
    }

    // Text Content
    if (message.isDeleted) {
      contentHtml += `<div class="message-text message-deleted">🚫 This message was deleted</div>`;
    } else if (message.content) {
      // Basic link parsing
      const urlRegex = /(https?:\/\/[^\s]+)/g;
      const textWithLinks = DOM.escapeHTML(message.content).replace(urlRegex, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>');
      contentHtml += `<div class="message-text">${textWithLinks}</div>`;
      
      if (message.isEdited) {
        contentHtml += `<span class="message-edited">(edited)</span>`;
      }
    }

    // Pinned Indicator
    if (message.isPinned) {
      contentHtml = `<div class="message-pinned-indicator">📌 Pinned</div>` + contentHtml;
    }

    // Footer (Time & Status)
    let statusHtml = '';
    if (isSent && !message.isDeleted) {
      // Aggregate status
      let highestStatus = 'sent';
      if (message.statuses && message.statuses.length > 0) {
        if (message.statuses.some(s => s.status === 'read')) highestStatus = 'read';
        else if (message.statuses.some(s => s.status === 'delivered')) highestStatus = 'delivered';
      }
      
      const checkmarks = highestStatus === 'read' ? '✓✓' : highestStatus === 'delivered' ? '✓✓' : '✓';
      statusHtml = `<div class="message-status ${highestStatus}">${checkmarks}</div>`;
    }

    // Reactions
    let reactionsHtml = '';
    if (message.reactions && message.reactions.length > 0) {
      // Group reactions by emoji
      const grouped = {};
      message.reactions.forEach(r => {
        if (!grouped[r.emoji]) grouped[r.emoji] = { count: 0, me: false, names: [] };
        grouped[r.emoji].count++;
        grouped[r.emoji].names.push(r.userName);
        if (r.userId === currentUserId) grouped[r.emoji].me = true;
      });

      reactionsHtml = `<div class="message-reactions">`;
      Object.entries(grouped).forEach(([emoji, data]) => {
        const tooltip = data.names.join(', ');
        reactionsHtml += `
          <div class="message-reaction ${data.me ? 'own' : ''}" data-emoji="${emoji}" title="${tooltip}" onclick="window.ChatBubble.react('${message.id}', '${emoji}')">
            ${emoji} <span class="message-reaction-count">${data.count}</span>
          </div>
        `;
      });
      reactionsHtml += `</div>`;
    }

    return `
      <div class="${wrapperClass}" id="msg-${message.id}" data-id="${message.id}">
        ${!isSent ? Avatar.render(message.senderAvatar, message.senderName, 'avatar-xs') : ''}
        <div class="message-bubble" oncontextmenu="window.ChatBubble.showContextMenu(event, '${message.id}', ${isSent})">
          ${!isSent && message.chatId.startsWith('grp_') ? `<div class="message-sender">${DOM.escapeHTML(message.senderName)}</div>` : ''}
          ${contentHtml}
          <div class="message-footer">
            <div class="message-time">${Format.time(message.createdAt)}</div>
            ${statusHtml}
          </div>
          ${reactionsHtml}
        </div>
      </div>
    `;
  },

  openMedia(url, type) {
    if (type === 'image') {
      const img = new Image();
      img.src = url;
      img.style.maxWidth = '100%';
      img.style.maxHeight = '80vh';
      img.style.objectFit = 'contain';
      
      Modal.show({
        title: 'Image Preview',
        content: img,
        width: '80vw'
      });
    }
  },

  react(messageId, emoji) {
    if (window.API && window.API.chats) {
      window.API.chats.reactMessage(messageId, emoji).catch(console.error);
      if (window.SocketClient) {
        window.SocketClient.emit('message:react', { messageId, emoji });
      }
    }
  },

  showContextMenu(e, messageId, isSent) {
    e.preventDefault();
    
    const message = window.Store.state.messages[window.Store.state.activeChatId]?.find(m => m.id === messageId);
    if (!message || message.isDeleted || message.type === 'system') return;

    // Remove any existing menus
    const existing = document.querySelector('.context-menu');
    if (existing) existing.remove();

    const menu = DOM.create('div', 'context-menu');
    menu.style.left = `${Math.min(e.pageX, window.innerWidth - 200)}px`;
    menu.style.top = `${Math.min(e.pageY, window.innerHeight - 250)}px`;

    const addAction = (label, icon, onClick, danger = false) => {
      const btn = DOM.create('button', `context-menu-item ${danger ? 'danger' : ''}`);
      btn.innerHTML = `<span>${icon}</span> <span>${label}</span>`;
      btn.onclick = () => {
        onClick();
        menu.remove();
      };
      menu.appendChild(btn);
    };

    addAction('Reply', '↩️', () => window.ChatUI?.setReplyTo(message));
    addAction('React', '😀', () => {
      // Position emoji picker near the menu
      const rect = { left: e.pageX, top: e.pageY, getBoundingClientRect: () => rect };
      window.EmojiPicker.toggle(rect, null, (emoji) => {
        this.react(messageId, emoji);
        window.EmojiPicker.close();
      });
    });
    
    if (message.type === 'text') {
      addAction('Copy', '📋', () => navigator.clipboard.writeText(message.content));
    }
    
    addAction(message.isPinned ? 'Unpin' : 'Pin', '📌', () => {
      window.API.chats.pinMessage(messageId).catch(console.error);
    });

    if (isSent && message.type === 'text') {
      addAction('Edit', '✏️', () => window.ChatUI?.setEditMessage(message));
    }

    if (isSent) {
      menu.appendChild(DOM.create('div', 'context-menu-divider'));
      addAction('Delete', '🗑️', () => {
        Modal.show({
          title: 'Delete Message',
          bodyHtml: '<p>Are you sure you want to delete this message?</p>',
          buttons: [
            { text: 'Cancel', className: 'btn-ghost' },
            { 
              text: 'Delete', 
              className: 'btn-danger',
              onClick: async () => {
                await window.API.chats.deleteMessage(messageId);
                if (window.SocketClient) {
                  window.SocketClient.emit('message:delete', { messageId });
                }
              }
            }
          ]
        });
      }, true);
    }

    document.body.appendChild(menu);

    const closeMenu = (e) => {
      if (!menu.contains(e.target)) {
        menu.remove();
        document.removeEventListener('click', closeMenu);
      }
    };
    setTimeout(() => document.addEventListener('click', closeMenu), 0);
  }
};
