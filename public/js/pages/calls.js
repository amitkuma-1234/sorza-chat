window.Pages = window.Pages || {};

window.Pages.Calls = {
  render() {
    return `
      <div class="app-layout" id="calls-layout">
        ${Header.renderNavRail()}
        
        ${Sidebar.render('Calls', `
          <button class="btn-icon" title="New Call" onclick="window.Pages.Calls.showNewCallModal()">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>
            <span style="position:absolute; top:-2px; right:-2px; background:var(--primary); font-size:10px; color:#fff; border-radius:50%; width:14px; height:14px; line-height:14px;">+</span>
          </button>
        `, 'Search calls...', null)}

        <div class="main-content" id="call-main-area">
          <div class="welcome-screen">
            <div class="welcome-screen-icon">📞</div>
            <h2>Calls</h2>
            <p>Start a voice or video call with your contacts.</p>
            <button class="btn btn-primary" style="margin-top: var(--space-6);" onclick="window.Pages.Calls.showNewCallModal()">New Call</button>
          </div>
        </div>
      </div>
    `;
  },

  async init() {
    Header.updateActiveNav();
    await this.loadCalls();
  },

  async loadCalls() {
    try {
      const res = await window.API.request('/calls');
      window.Store.set('calls', res.calls || []);
      this.renderCallList();
    } catch (e) {
      console.error(e);
      Toast.show('Error', 'Failed to load call history', 'error');
    }
  },

  renderCallList() {
    const listEl = document.getElementById('sidebar-list');
    if (!listEl) return;

    const calls = window.Store.state.calls;
    const currentUserId = window.Store.state.user?.id;
    
    if (calls.length === 0) {
      listEl.innerHTML = Sidebar.renderEmpty('No recent calls', '📞');
      return;
    }

    listEl.innerHTML = calls.map(call => {
      const isCaller = call.callerId === currentUserId;
      let icon = '', typeStr = '';
      
      if (call.status === 'missed' || (call.status === 'ringing' && !isCaller)) {
        icon = '↙️'; typeStr = 'Missed';
      } else if (isCaller) {
        icon = '↗️'; typeStr = 'Outgoing';
      } else {
        icon = '↙️'; typeStr = 'Incoming';
      }
      
      const iconClass = typeStr.toLowerCase();
      
      // Determine avatar/name
      let displayAvatar, displayName, otherUserId;
      if (call.isGroup) {
        displayName = 'Group Call';
        displayAvatar = null;
      } else {
        if (isCaller) {
          // Find other participant from names list (rough heuristic for UI)
          displayName = call.participantNames || 'Unknown';
          // Actually, for direct calls, we'd ideally have the other user ID in the call object directly from the query
          // In a real app we'd fetch the specific other user. For this UI, we just use the name string from GROUP_CONCAT.
          displayAvatar = null; // Will fallback to initials
        } else {
          displayName = call.callerName;
          displayAvatar = call.callerAvatar;
          otherUserId = call.callerId;
        }
      }
      
      return `
        <div class="call-list-item" onclick="window.Pages.Calls.showCallDetails('${call.id}')">
          <div class="call-item-icon">
            ${Avatar.render(displayAvatar, displayName, 'avatar-md')}
          </div>
          <div class="call-item-info">
            <div class="call-item-name">${DOM.escapeHTML(displayName)}</div>
            <div class="call-item-meta">
              <span class="call-type-icon ${iconClass}">${icon}</span>
              ${Format.date(call.startedAt)} at ${Format.time(call.startedAt)}
            </div>
          </div>
          <button class="call-action-btn" title="Voice Call" onclick="event.stopPropagation(); window.Pages.Calls.callAgain('${call.id}', 'voice')">
             <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="2" fill="none"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>
          </button>
        </div>
      `;
    }).join('');
  },

  showCallDetails(callId) {
    const call = window.Store.state.calls.find(c => c.id === callId);
    if (!call) return;
    
    const isCaller = call.callerId === window.Store.state.user?.id;
    const displayName = isCaller ? (call.participantNames || 'Unknown') : call.callerName;
    const duration = call.endedAt ? Math.round((new Date(call.endedAt) - new Date(call.startedAt))/1000) : 0;
    
    const mainArea = document.getElementById('call-main-area');
    mainArea.innerHTML = `
      <div style="padding: var(--space-8); display: flex; flex-direction: column; align-items: center; text-align: center; max-width: 600px; margin: 0 auto; animation: fadeIn 0.3s ease;">
        <div style="margin-bottom: var(--space-4);">
          ${Avatar.render(isCaller ? null : call.callerAvatar, displayName, 'avatar-xl')}
        </div>
        <h2 style="font-size: var(--font-2xl); margin-bottom: var(--space-2);">${DOM.escapeHTML(displayName)}</h2>
        <p style="color: var(--text-tertiary); margin-bottom: var(--space-8);">${call.type === 'video' ? 'Video' : 'Voice'} Call • ${call.status}</p>
        
        <div style="display: flex; gap: var(--space-4); margin-bottom: var(--space-8);">
          <button class="btn-icon" style="width: 56px; height: 56px; font-size: 24px; background: var(--bg-surface); border: 1px solid var(--border-primary);" onclick="window.Pages.Calls.callAgain('${call.id}', 'voice')">
            📞
          </button>
          <button class="btn-icon" style="width: 56px; height: 56px; font-size: 24px; background: var(--bg-surface); border: 1px solid var(--border-primary);" onclick="window.Pages.Calls.callAgain('${call.id}', 'video')">
            📹
          </button>
        </div>
        
        <div class="card" style="width: 100%; text-align: left;">
          <div style="display: flex; justify-content: space-between; padding: var(--space-2) 0; border-bottom: 1px solid var(--border-primary);">
            <span style="color: var(--text-secondary);">Date</span>
            <span>${Format.date(call.startedAt)} ${Format.time(call.startedAt)}</span>
          </div>
          <div style="display: flex; justify-content: space-between; padding: var(--space-2) 0; border-bottom: 1px solid var(--border-primary);">
            <span style="color: var(--text-secondary);">Duration</span>
            <span>${Format.duration(duration)}</span>
          </div>
          <div style="display: flex; justify-content: space-between; padding: var(--space-2) 0;">
            <span style="color: var(--text-secondary);">Data used</span>
            <span>~${Format.fileSize(duration * (call.type === 'video' ? 1024 * 1024 : 100 * 1024))}</span>
          </div>
        </div>
      </div>
    `;
  },

  callAgain(callId, type) {
    const call = window.Store.state.calls.find(c => c.id === callId);
    if (!call) return;
    
    const isCaller = call.callerId === window.Store.state.user?.id;
    // We need the other user's ID to call them. For simplicity in this UI demo:
    // we assume we have a chat with them or we search for them.
    Toast.show('Info', 'In a full implementation, this would initiate a call directly to the user ID.', 'info');
  },

  showNewCallModal() {
    Modal.show({
      title: 'New Call',
      bodyHtml: `
        <div class="input-group" style="margin-bottom: var(--space-4);">
          <input type="text" id="call-search-input" class="input" placeholder="Search contacts...">
        </div>
        <div id="call-search-results" style="max-height: 300px; overflow-y: auto;">
          <div class="empty-state-text">Type to search</div>
        </div>
      `,
      buttons: [
        { text: 'Cancel', className: 'btn-ghost' }
      ]
    });

    const input = document.getElementById('call-search-input');
    const results = document.getElementById('call-search-results');
    
    let searchTimeout;
    input.addEventListener('input', (e) => {
      clearTimeout(searchTimeout);
      const query = e.target.value.trim();
      
      if (!query) {
        results.innerHTML = '<div class="empty-state-text">Type to search</div>';
        return;
      }
      
      results.innerHTML = '<div style="display:flex; justify-content:center; padding: 20px;"><div class="spinner"></div></div>';
      
      searchTimeout = setTimeout(async () => {
        try {
          const res = await window.API.users.search(query);
          if (res.users.length === 0) {
            results.innerHTML = '<div class="empty-state-text">No users found</div>';
            return;
          }
          
          results.innerHTML = res.users.map(u => `
            <div class="list-item" style="border: 1px solid var(--border-primary); margin-bottom: 8px; border-radius: var(--radius-md);">
              ${Avatar.render(u.avatar, u.fullName, 'avatar-md')}
              <div class="list-item-content">
                <div class="list-item-title">${DOM.escapeHTML(u.fullName)}</div>
                <div class="list-item-subtitle">@${DOM.escapeHTML(u.username)}</div>
              </div>
              <div style="display: flex; gap: 8px;">
                <button class="btn-icon" onclick="window.Pages.Calls.initiateCall('${u.id}', '${DOM.escapeHTML(u.fullName)}', '${u.avatar || ''}', 'voice')">📞</button>
                <button class="btn-icon" onclick="window.Pages.Calls.initiateCall('${u.id}', '${DOM.escapeHTML(u.fullName)}', '${u.avatar || ''}', 'video')">📹</button>
              </div>
            </div>
          `).join('');
        } catch (err) {
          results.innerHTML = '<div class="empty-state-text">Error searching users</div>';
        }
      }, 500);
    });
    
    setTimeout(() => input.focus(), 100);
  },

  initiateCall(userId, name, avatar, type) {
    Modal.closeAll();
    window.CallUI.startCall(userId, name, avatar, type);
  }
};
