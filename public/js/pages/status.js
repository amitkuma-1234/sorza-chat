window.Pages = window.Pages || {};

window.Pages.Status = {
  usersWithStatus: [],
  myStatuses: [],
  viewerIndex: 0,
  viewerStatusIndex: 0,
  viewerActive: false,
  viewerTimeout: null,

  render() {
    return `
      <div class="app-layout" id="status-layout">
        ${Header.renderNavRail()}
        
        ${Sidebar.render('Status', '', 'Search...', this.handleSearch.bind(this))}

        <div class="main-content" id="status-main-area">
          <div class="welcome-screen">
            <div class="welcome-screen-icon">⭕</div>
            <h2>Status</h2>
            <p>Share ephemeral updates with your contacts.</p>
            <button class="btn btn-primary" style="margin-top: var(--space-6);" onclick="window.Pages.Status.showCreator()">Create Status</button>
          </div>
        </div>
        
        <div class="status-viewer" id="status-viewer"></div>
      </div>
    `;
  },

  async init() {
    Header.updateActiveNav();
    await this.loadData();
  },

  async loadData() {
    try {
      const [allRes, mineRes] = await Promise.all([
        window.API.request('/status'),
        window.API.request('/status/mine')
      ]);
      
      this.usersWithStatus = allRes.users || [];
      this.myStatuses = mineRes.statuses || [];
      
      this.renderSidebar();
    } catch (e) {
      console.error('Failed to load statuses', e);
      Toast.show('Error', 'Failed to load statuses', 'error');
    }
  },

  handleSearch(query) {
    if (!query) {
      this.renderSidebar();
      return;
    }
    const lowerQuery = query.toLowerCase();
    const filtered = this.usersWithStatus.filter(u => u.fullName.toLowerCase().includes(lowerQuery));
    this.renderSidebarList(filtered);
  },

  renderSidebar() {
    this.renderSidebarList(this.usersWithStatus);
  },

  renderSidebarList(users) {
    const listEl = document.getElementById('sidebar-list');
    if (!listEl) return;

    let html = '';
    
    // My Status
    const me = window.Store.state.user;
    if (me) {
      const hasMine = this.myStatuses.length > 0;
      const lastStatus = hasMine ? this.myStatuses[this.myStatuses.length - 1] : null;
      
      html += `
        <div style="padding: 12px 20px; font-weight: 600; color: var(--text-tertiary); font-size: 12px; text-transform: uppercase;">My Status</div>
        <button class="list-item" onclick="window.Pages.Status.${hasMine ? 'viewMyStatus()' : 'showCreator()'}">
          <div class="status-ring ${hasMine ? 'unviewed' : ''}" style="padding: ${hasMine ? '2px' : '0'};">
            <div class="status-ring-inner">
              ${Avatar.render(me.avatar, me.fullName, 'avatar-md')}
            </div>
            ${!hasMine ? '<div style="position:absolute; bottom:-2px; right:-2px; background:var(--primary); color:#fff; border-radius:50%; width:20px; height:20px; display:flex; align-items:center; justify-content:center; font-size:16px; font-weight:bold; border:2px solid var(--bg-surface);">+</div>' : ''}
          </div>
          <div class="list-item-content" style="margin-left: 12px;">
            <div class="list-item-title">My Status</div>
            <div class="list-item-subtitle">${hasMine ? Format.relativeTime(lastStatus.createdAt) : 'Tap to add status update'}</div>
          </div>
        </button>
      `;
    }

    if (users.length > 0) {
      html += `<div style="padding: 12px 20px; font-weight: 600; color: var(--text-tertiary); font-size: 12px; text-transform: uppercase; margin-top: 8px;">Recent Updates</div>`;
      
      users.forEach((user, index) => {
        const isUnviewed = user.hasUnviewed;
        const lastStatus = user.statuses[user.statuses.length - 1];
        
        html += `
          <button class="list-item" onclick="window.Pages.Status.openViewer(${index})">
            <div class="status-ring ${isUnviewed ? 'unviewed' : 'viewed'}">
              <div class="status-ring-inner">
                ${Avatar.render(user.avatar, user.fullName, 'avatar-md')}
              </div>
            </div>
            <div class="list-item-content" style="margin-left: 12px;">
              <div class="list-item-title">${DOM.escapeHTML(user.fullName)}</div>
              <div class="list-item-subtitle">${Format.relativeTime(lastStatus.createdAt)}</div>
            </div>
          </button>
        `;
      });
    }

    listEl.innerHTML = html;
  },

  // --- Viewer ---

  viewMyStatus() {
    this.viewerIndex = -1; // -1 means "me"
    this.viewerStatusIndex = 0;
    this.renderViewer();
  },

  openViewer(userIndex) {
    this.viewerIndex = userIndex;
    // Find first unviewed status, or start from 0
    const user = this.usersWithStatus[userIndex];
    let startIndex = 0;
    for (let i = 0; i < user.statuses.length; i++) {
      if (!user.statuses[i].viewed) {
        startIndex = i;
        break;
      }
    }
    this.viewerStatusIndex = startIndex;
    this.renderViewer();
  },

  renderViewer() {
    const viewer = document.getElementById('status-viewer');
    if (!viewer) return;

    let user, statuses;
    if (this.viewerIndex === -1) {
      user = window.Store.state.user;
      statuses = this.myStatuses;
    } else {
      user = this.usersWithStatus[this.viewerIndex];
      statuses = user.statuses;
    }

    if (!statuses || statuses.length === 0) {
      this.closeViewer();
      return;
    }

    const currentStatus = statuses[this.viewerStatusIndex];
    this.markAsViewed(currentStatus.id);

    // Progress bars HTML
    let progressBarsHtml = '';
    for (let i = 0; i < statuses.length; i++) {
      let width = i < this.viewerStatusIndex ? '100%' : '0%';
      progressBarsHtml += `
        <div class="status-progress-bar">
          <div class="status-progress-fill" id="status-progress-${i}" style="width: ${width};"></div>
        </div>
      `;
    }

    // Content HTML
    let contentHtml = '';
    if (currentStatus.type === 'text') {
      contentHtml = `
        <div class="status-viewer-text" style="background: ${currentStatus.backgroundColor || '#075e54'}; font-family: ${currentStatus.fontStyle || 'inherit'};">
          ${DOM.escapeHTML(currentStatus.content)}
        </div>
      `;
    } else if (currentStatus.type === 'image') {
      contentHtml = `<img src="${currentStatus.mediaUrl}" class="status-viewer-media" alt="Status">`;
    } else if (currentStatus.type === 'video') {
      contentHtml = `<video src="${currentStatus.mediaUrl}" class="status-viewer-media" autoplay playsinline id="status-video"></video>`;
    }

    // Views footer (only for my status)
    let viewsFooter = '';
    if (this.viewerIndex === -1) {
      viewsFooter = `
        <div class="status-views" onclick="window.Pages.Status.showViewsModal('${currentStatus.id}')">
          <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
          ${currentStatus.viewCount} views
        </div>
        <button class="btn-icon" style="position: absolute; right: 20px; bottom: 20px; background: rgba(0,0,0,0.5); color: #fff;" onclick="window.Pages.Status.deleteStatus('${currentStatus.id}')">🗑️</button>
      `;
    } else if (currentStatus.content && currentStatus.type !== 'text') {
      viewsFooter = `<div class="status-caption">${DOM.escapeHTML(currentStatus.content)}</div>`;
    }

    viewer.innerHTML = `
      <div class="status-viewer-header">
        <div class="status-progress-bars">${progressBarsHtml}</div>
        <div class="status-viewer-user">
          <div class="status-viewer-info">
            <button class="status-viewer-close" onclick="window.Pages.Status.closeViewer()">←</button>
            ${Avatar.render(user.avatar, user.fullName, 'avatar-sm')}
            <div>
              <div class="status-viewer-name">${DOM.escapeHTML(user.fullName)}</div>
              <div class="status-viewer-time">${Format.relativeTime(currentStatus.createdAt)}</div>
            </div>
          </div>
        </div>
      </div>
      
      <div class="status-viewer-content">
        ${contentHtml}
        <div class="status-nav prev" onclick="window.Pages.Status.prevStatus()"></div>
        <div class="status-nav next" onclick="window.Pages.Status.nextStatus()"></div>
      </div>
      
      <div class="status-viewer-footer">
        ${viewsFooter}
      </div>
    `;

    viewer.classList.add('active');
    this.viewerActive = true;
    
    this.startViewerTimer(currentStatus.type === 'video');
  },

  markAsViewed(statusId) {
    if (this.viewerIndex !== -1) { // Not my own
      const user = this.usersWithStatus[this.viewerIndex];
      const status = user.statuses.find(s => s.id === statusId);
      if (status && !status.viewed) {
        status.viewed = true;
        window.API.request(`/status/${statusId}/view`, { method: 'POST' }).catch(console.error);
        
        // Re-evaluate user hasUnviewed
        user.hasUnviewed = user.statuses.some(s => !s.viewed);
        this.renderSidebar(); // Update rings in background
      }
    }
  },

  startViewerTimer(isVideo) {
    clearTimeout(this.viewerTimeout);
    
    const duration = isVideo ? 0 : 5000; // 5s for images/text, 0 means wait for video end
    const progressFill = document.getElementById(`status-progress-${this.viewerStatusIndex}`);
    
    if (progressFill) {
      if (isVideo) {
        const video = document.getElementById('status-video');
        if (video) {
          video.onended = () => this.nextStatus();
          video.ontimeupdate = () => {
            if (video.duration) {
              progressFill.style.width = `${(video.currentTime / video.duration) * 100}%`;
            }
          };
        }
      } else {
        // Simple CSS transition for progress
        progressFill.style.transition = `width ${duration}ms linear`;
        // Small delay to allow transition to apply from 0
        setTimeout(() => {
          if (progressFill) progressFill.style.width = '100%';
        }, 50);
        
        this.viewerTimeout = setTimeout(() => {
          this.nextStatus();
        }, duration);
      }
    }
  },

  nextStatus() {
    clearTimeout(this.viewerTimeout);
    
    let statuses;
    if (this.viewerIndex === -1) statuses = this.myStatuses;
    else statuses = this.usersWithStatus[this.viewerIndex].statuses;
    
    if (this.viewerStatusIndex < statuses.length - 1) {
      this.viewerStatusIndex++;
      this.renderViewer();
    } else {
      // Go to next user
      if (this.viewerIndex === -1 || this.viewerIndex >= this.usersWithStatus.length - 1) {
        this.closeViewer();
      } else {
        this.viewerIndex++;
        this.viewerStatusIndex = 0;
        this.renderViewer();
      }
    }
  },

  prevStatus() {
    clearTimeout(this.viewerTimeout);
    
    if (this.viewerStatusIndex > 0) {
      this.viewerStatusIndex--;
      this.renderViewer();
    } else {
      // Go to prev user
      if (this.viewerIndex > 0) {
        this.viewerIndex--;
        const statuses = this.usersWithStatus[this.viewerIndex].statuses;
        this.viewerStatusIndex = statuses.length - 1;
        this.renderViewer();
      } else {
        // At very beginning
        this.viewerStatusIndex = 0;
        this.renderViewer();
      }
    }
  },

  closeViewer() {
    clearTimeout(this.viewerTimeout);
    this.viewerActive = false;
    const viewer = document.getElementById('status-viewer');
    if (viewer) {
      viewer.classList.remove('active');
      setTimeout(() => viewer.innerHTML = '', 300);
    }
  },

  // --- Creator ---

  showCreator() {
    const mainArea = document.getElementById('status-main-area');
    mainArea.innerHTML = `
      <div class="status-creator" style="animation: fadeInUp 0.3s ease;">
        <div class="status-creator-header">
          <button class="btn-icon" onclick="window.Pages.Status.render()">✖</button>
          <h3 style="font-size: var(--font-lg);">Create Status</h3>
          <button class="btn btn-primary btn-sm" id="send-status-btn" onclick="window.Pages.Status.submitStatus()">Send</button>
        </div>
        
        <div class="status-creator-body">
          <div class="status-creator-preview" id="status-preview-container" style="background: #075e54;">
            <textarea class="status-text-input" id="status-text" placeholder="Type a status..." autofocus></textarea>
          </div>
          
          <div class="status-creator-tools">
            <button class="btn-icon" title="Change Background" onclick="window.Pages.Status.changeBgColor()">🎨</button>
            <button class="btn-icon" title="Change Font" onclick="window.Pages.Status.changeFont()">T</button>
            <button class="btn-icon" title="Add Media" onclick="document.getElementById('status-media-input').click()">📷</button>
            <input type="file" id="status-media-input" accept="image/*,video/*" style="display:none" onchange="window.Pages.Status.handleMediaSelect(event)">
          </div>
        </div>
      </div>
    `;
    
    this.currentBgIndex = 0;
    this.currentFontIndex = 0;
    this.selectedMediaFile = null;
  },

  bgColors: ['#075e54', '#5e0735', '#07165e', '#5e3a07', '#1b075e', '#000000'],
  fonts: ['inherit', 'monospace', 'serif', 'Impact', 'Comic Sans MS'],
  currentBgIndex: 0,
  currentFontIndex: 0,
  selectedMediaFile: null,

  changeBgColor() {
    this.currentBgIndex = (this.currentBgIndex + 1) % this.bgColors.length;
    document.getElementById('status-preview-container').style.background = this.bgColors[this.currentBgIndex];
  },

  changeFont() {
    this.currentFontIndex = (this.currentFontIndex + 1) % this.fonts.length;
    document.getElementById('status-text').style.fontFamily = this.fonts[this.currentFontIndex];
  },

  handleMediaSelect(e) {
    const file = e.target.files[0];
    if (!file) return;
    
    this.selectedMediaFile = file;
    const container = document.getElementById('status-preview-container');
    const textVal = document.getElementById('status-text').value;
    
    const url = URL.createObjectURL(file);
    if (file.type.startsWith('image/')) {
      container.innerHTML = `
        <img src="${url}">
        <div style="position:absolute; bottom:0; width:100%; padding:10px; background:rgba(0,0,0,0.5);">
          <input type="text" id="status-caption" class="input" style="background:transparent; border:none; color:#fff;" placeholder="Add a caption..." value="${textVal}">
        </div>
      `;
    } else {
       container.innerHTML = `
        <video src="${url}" controls></video>
        <div style="position:absolute; bottom:0; width:100%; padding:10px; background:rgba(0,0,0,0.5);">
          <input type="text" id="status-caption" class="input" style="background:transparent; border:none; color:#fff;" placeholder="Add a caption..." value="${textVal}">
        </div>
      `;
    }
    container.style.background = '#000';
  },

  async submitStatus() {
    const btn = document.getElementById('send-status-btn');
    btn.disabled = true;
    btn.textContent = 'Sending...';

    try {
      let payload = { privacy: 'everyone' };
      
      if (this.selectedMediaFile) {
        const uploadRes = await window.API.upload.file(this.selectedMediaFile);
        payload.type = uploadRes.type;
        payload.mediaUrl = uploadRes.url;
        payload.content = document.getElementById('status-caption')?.value || '';
      } else {
        const content = document.getElementById('status-text').value;
        if (!content.trim()) throw new Error('Status cannot be empty');
        
        payload.type = 'text';
        payload.content = content;
        payload.backgroundColor = this.bgColors[this.currentBgIndex];
        payload.fontStyle = this.fonts[this.currentFontIndex];
      }

      await window.API.request('/status', { method: 'POST', body: payload });
      Toast.show('Success', 'Status updated');
      
      // Reload Data
      await this.loadData();
      
      // Return to welcome screen
      const mainArea = document.getElementById('status-main-area');
      mainArea.innerHTML = `
        <div class="welcome-screen">
          <div class="welcome-screen-icon">⭕</div>
          <h2>Status</h2>
          <p>Share ephemeral updates with your contacts.</p>
          <button class="btn btn-primary" style="margin-top: var(--space-6);" onclick="window.Pages.Status.showCreator()">Create Status</button>
        </div>
      `;
      
    } catch (e) {
      Toast.show('Error', e.message, 'error');
      btn.disabled = false;
      btn.textContent = 'Send';
    }
  },

  // --- Management ---

  async showViewsModal(statusId) {
    try {
      const res = await window.API.request(`/status/${statusId}/viewers`);
      
      Modal.show({
        title: 'Viewed By',
        bodyHtml: `
          <div style="display:flex; flex-direction:column; gap:12px;">
            ${res.viewers.length === 0 ? '<div class="empty-state-text" style="text-align:center;">No views yet</div>' : ''}
            ${res.viewers.map(v => `
              <div style="display:flex; align-items:center; gap:12px;">
                ${Avatar.render(v.avatar, v.fullName, 'avatar-sm')}
                <div style="flex:1;">
                  <div style="font-weight:500;">${DOM.escapeHTML(v.fullName)}</div>
                  <div style="font-size:12px; color:var(--text-tertiary);">${Format.relativeTime(v.viewedAt)}</div>
                </div>
              </div>
            `).join('')}
          </div>
        `
      });
    } catch (e) {
      console.error(e);
    }
  },

  async deleteStatus(statusId) {
    if (confirm('Delete this status update?')) {
      try {
        await window.API.request(`/status/${statusId}`, { method: 'DELETE' });
        this.closeViewer();
        await this.loadData();
        Toast.show('Success', 'Status deleted');
      } catch (e) {
        Toast.show('Error', 'Failed to delete status', 'error');
      }
    }
  }
};
