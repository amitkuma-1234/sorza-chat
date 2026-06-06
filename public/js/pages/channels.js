window.Pages = window.Pages || {};

window.Pages.Channels = {
  render() {
    return `
      <div class="app-layout" id="channels-layout">
        ${Header.renderNavRail()}
        
        ${Sidebar.render('Channels', `
          <button class="btn-icon" title="Create Channel" onclick="window.Pages.Channels.showCreateModal()">
             <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
             <span style="position:absolute; top:-2px; right:-2px; background:var(--primary); font-size:10px; color:#fff; border-radius:50%; width:14px; height:14px; line-height:14px;">+</span>
          </button>
        `, 'Search channels...', this.handleSearch.bind(this))}

        <div class="main-content" id="channel-main-area">
          <div class="welcome-screen">
            <div class="welcome-screen-icon">📡</div>
            <h2>Channels</h2>
            <p>Stay updated on topics that matter to you. Find, follow, and get notified.</p>
            <button class="btn btn-primary" style="margin-top: var(--space-6);" onclick="window.Pages.Channels.showCreateModal()">Create Channel</button>
          </div>
        </div>
      </div>
    `;
  },

  async init() {
    Header.updateActiveNav();
    await this.loadChannels();
  },

  async loadChannels() {
    try {
      const res = await window.API.request('/channels');
      window.Store.set('channels', res.channels || []);
      this.renderList();
    } catch (e) {
      Toast.show('Error', 'Failed to load channels', 'error');
    }
  },

  handleSearch(query) {
    if (!query) {
      this.renderList();
      return;
    }
    const lowerQuery = query.toLowerCase();
    const filtered = window.Store.state.channels.filter(c => 
      c.name.toLowerCase().includes(lowerQuery) || 
      (c.description && c.description.toLowerCase().includes(lowerQuery))
    );
    this.renderList(filtered);
  },

  renderList(channelsToRender = null) {
    const listEl = document.getElementById('sidebar-list');
    if (!listEl) return;

    const channels = channelsToRender || window.Store.state.channels;
    
    if (channels.length === 0) {
      listEl.innerHTML = Sidebar.renderEmpty('No channels found', '📡');
      return;
    }

    listEl.innerHTML = channels.map(channel => `
      <button class="list-item" onclick="window.Pages.Channels.loadChannel('${channel.id}')">
        <div style="width: 48px; height: 48px; border-radius: 50%; background: var(--bg-tertiary); display: flex; align-items: center; justify-content: center; font-size: 20px; overflow: hidden; flex-shrink: 0; border: 2px solid var(--border-primary);">
          ${channel.avatar ? `<img src="${channel.avatar}" style="width:100%; height:100%; object-fit:cover;">` : '📢'}
        </div>
        <div class="list-item-content">
          <div class="list-item-title">${DOM.escapeHTML(channel.name)}</div>
          <div class="list-item-subtitle">${DOM.escapeHTML(channel.description || 'Channel')}</div>
        </div>
      </button>
    `).join('');
  },

  async loadChannel(id) {
    try {
      const res = await window.API.request(`/channels/${id}`);
      const channel = res.channel;
      const posts = res.posts || [];
      const currentUserId = window.Store.state.user?.id;
      const isAdmin = channel.ownerId === currentUserId;
      // We don't have explicit following state in this mock return without extra API call, 
      // but in real app we'd know if current user follows
      const isFollowing = true; 

      const mainArea = document.getElementById('channel-main-area');
      
      let html = `
        <div class="chat-header" style="height: 80px;">
          <div style="width: 50px; height: 50px; border-radius: 50%; background: var(--bg-surface); display: flex; align-items: center; justify-content: center; font-size: 24px; box-shadow: var(--shadow-sm); border: 1px solid var(--border-primary); overflow: hidden; margin-right: var(--space-3);">
            ${channel.avatar ? `<img src="${channel.avatar}" style="width:100%; height:100%; object-fit:cover;">` : '📢'}
          </div>
          
          <div class="chat-header-info">
            <div class="chat-header-name" style="font-size: var(--font-lg); font-weight: 700;">${DOM.escapeHTML(channel.name)}</div>
            <div class="chat-header-status">${res.followerCount || 0} followers</div>
          </div>
          
          <div class="chat-header-actions">
            ${!isAdmin ? `<button class="btn ${isFollowing ? 'btn-secondary' : 'btn-primary'} btn-sm">${isFollowing ? 'Following' : 'Follow'}</button>` : ''}
            <button class="btn-icon" title="Channel Info">ℹ️</button>
          </div>
        </div>
        
        <div style="flex: 1; overflow-y: auto; padding: var(--space-5); background: var(--bg-tertiary);" id="channel-posts-area">
      `;
      
      if (isAdmin) {
        html += `
          <div class="card" style="margin-bottom: var(--space-5); background: var(--bg-surface); border-color: var(--primary);">
            <div style="display: flex; gap: var(--space-3); align-items: flex-start;">
               ${Avatar.render(window.Store.state.user?.avatar, window.Store.state.user?.fullName, 'avatar-md')}
               <div style="flex:1;">
                 <textarea id="new-post-input" class="input" placeholder="Write an update..." style="width: 100%; border: none; background: transparent; resize: none; min-height: 40px; padding: 0; outline: none; margin-bottom: var(--space-3); font-size: var(--font-md);"></textarea>
                 <div style="display: flex; justify-content: space-between; align-items: center; padding-top: var(--space-2); border-top: 1px solid var(--border-primary);">
                   <div style="display: flex; gap: var(--space-2);">
                     <button class="btn-icon" title="Add Image">🖼️</button>
                     <button class="btn-icon" title="Add Poll">📊</button>
                   </div>
                   <button class="btn btn-primary btn-sm" onclick="window.Pages.Channels.createPost('${channel.id}')">Post Update</button>
                 </div>
               </div>
            </div>
          </div>
        `;
      }
      
      if (posts.length === 0) {
        html += `<div class="empty-state"><div class="empty-state-text">No updates yet.</div></div>`;
      } else {
        html += posts.map(post => `
          <div class="channel-post">
            <div class="post-header">
              <div class="post-author">
                <div style="width: 36px; height: 36px; border-radius: 50%; background: var(--primary); display: flex; align-items: center; justify-content: center; font-size: 16px; overflow: hidden; border: 2px solid var(--border-primary);">
                  ${channel.avatar ? `<img src="${channel.avatar}" style="width:100%; height:100%; object-fit:cover;">` : '📢'}
                </div>
                <div class="post-author-info">
                  <div class="post-author-name">${DOM.escapeHTML(channel.name)}</div>
                  <div class="post-date">${Format.date(post.createdAt)} ${Format.time(post.createdAt)}</div>
                </div>
              </div>
              <button class="btn-icon" style="opacity: 0.5;">⋮</button>
            </div>
            
            <div class="post-content">${DOM.escapeHTML(post.content)}</div>
            
            ${post.mediaUrl ? `
              <div class="post-media">
                ${post.type === 'video' ? `<video src="${post.mediaUrl}" controls></video>` : `<img src="${post.mediaUrl}">`}
              </div>
            ` : ''}
            
            <div class="post-footer">
              <div class="post-actions">
                <button class="btn-icon" style="border: 1px solid var(--border-primary); border-radius: var(--radius-full); padding: 4px 12px; width: auto; font-size: var(--font-sm); gap: 4px;">❤️ <span>0</span></button>
              </div>
              <div style="font-size: var(--font-xs); color: var(--text-tertiary);">0 views</div>
            </div>
          </div>
        `).join('');
      }
      
      html += `</div>`;
      mainArea.innerHTML = html;
      
    } catch (e) {
      console.error(e);
      Toast.show('Error', 'Failed to load channel details', 'error');
    }
  },

  async createPost(channelId) {
    const input = document.getElementById('new-post-input');
    const content = input.value.trim();
    if (!content) return;
    
    try {
      await window.API.request(`/channels/${channelId}/posts`, {
        method: 'POST',
        body: { type: 'text', content }
      });
      Toast.show('Success', 'Update posted successfully');
      this.loadChannel(channelId);
    } catch (e) {
      Toast.show('Error', e.message, 'error');
    }
  },

  showCreateModal() {
    Modal.show({
      title: 'Create Channel',
      bodyHtml: `
        <div class="input-group" style="margin-bottom: var(--space-4);">
          <label>Channel Name</label>
          <input type="text" id="channel-name" class="input" placeholder="E.g. Tech News Updates" required>
        </div>
        <div class="input-group" style="margin-bottom: var(--space-4);">
          <label>Description</label>
          <textarea id="channel-desc" class="input" placeholder="What is this channel about?"></textarea>
        </div>
      `,
      buttons: [
        { text: 'Cancel', className: 'btn-ghost' },
        { 
          text: 'Create Channel', 
          className: 'btn-primary',
          onClick: async () => {
            const name = document.getElementById('channel-name').value.trim();
            const description = document.getElementById('channel-desc').value.trim();
            
            if (!name) {
              Toast.show('Error', 'Name is required', 'error');
              return true;
            }
            
            try {
              const res = await window.API.request('/channels', {
                method: 'POST',
                body: { name, description }
              });
              await this.loadChannels();
              this.loadChannel(res.channel.id);
              Toast.show('Success', 'Channel created!');
              return false;
            } catch (e) {
              Toast.show('Error', e.message, 'error');
              return true;
            }
          }
        }
      ]
    });
  }
};
