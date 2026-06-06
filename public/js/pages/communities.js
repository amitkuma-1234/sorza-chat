window.Pages = window.Pages || {};

window.Pages.Communities = {
  render() {
    return `
      <div class="app-layout" id="communities-layout">
        ${Header.renderNavRail()}
        
        ${Sidebar.render('Communities', `
          <button class="btn-icon" title="New Community" onclick="window.Pages.Communities.showCreateModal()">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
            <span style="position:absolute; top:-2px; right:-2px; background:var(--primary); font-size:10px; color:#fff; border-radius:50%; width:14px; height:14px; line-height:14px;">+</span>
          </button>
        `, 'Search communities...', null)}

        <div class="main-content" id="community-main-area">
          <div class="welcome-screen">
            <div class="welcome-screen-icon">🏛️</div>
            <h2>Communities</h2>
            <p>Bring your groups together under one umbrella.</p>
            <button class="btn btn-primary" style="margin-top: var(--space-6);" onclick="window.Pages.Communities.showCreateModal()">Start a Community</button>
          </div>
        </div>
      </div>
    `;
  },

  async init() {
    Header.updateActiveNav();
    await this.loadCommunities();
  },

  async loadCommunities() {
    try {
      const res = await window.API.request('/communities');
      window.Store.set('communities', res.communities || []);
      this.renderList();
    } catch (e) {
      Toast.show('Error', 'Failed to load communities', 'error');
    }
  },

  renderList() {
    const listEl = document.getElementById('sidebar-list');
    if (!listEl) return;

    const communities = window.Store.state.communities;
    
    if (communities.length === 0) {
      listEl.innerHTML = Sidebar.renderEmpty('No communities yet. Build your network!', '🏛️');
      return;
    }

    listEl.innerHTML = communities.map(comm => `
      <button class="list-item" onclick="window.Pages.Communities.loadCommunity('${comm.id}')">
        <div style="width: 48px; height: 48px; border-radius: var(--radius-lg); background: var(--bg-tertiary); display: flex; align-items: center; justify-content: center; font-size: 24px; overflow: hidden; flex-shrink: 0;">
          ${comm.avatar ? `<img src="${comm.avatar}" style="width:100%; height:100%; object-fit:cover;">` : '🏛️'}
        </div>
        <div class="list-item-content">
          <div class="list-item-title">${DOM.escapeHTML(comm.name)}</div>
          <div class="list-item-subtitle">${DOM.escapeHTML(comm.description || 'No description')}</div>
        </div>
      </button>
    `).join('');
  },

  async loadCommunity(id) {
    try {
      const res = await window.API.request(`/communities/${id}`);
      const comm = res.community;
      const groups = res.groups || [];
      
      const mainArea = document.getElementById('community-main-area');
      
      let html = `
        <div class="community-header">
          <div class="community-title-wrap">
            <div style="width: 80px; height: 80px; border-radius: var(--radius-xl); background: var(--bg-surface); display: flex; align-items: center; justify-content: center; font-size: 40px; box-shadow: var(--shadow-md); border: 1px solid var(--border-primary); overflow: hidden;">
              ${comm.avatar ? `<img src="${comm.avatar}" style="width:100%; height:100%; object-fit:cover;">` : '🏛️'}
            </div>
            <div>
              <h2 style="font-size: var(--font-2xl); font-weight: 800; margin-bottom: 8px;">${DOM.escapeHTML(comm.name)}</h2>
              <div class="community-stats">
                <div class="community-stat">👥 ${groups.length} Groups</div>
                <div class="community-stat">👤 ${res.memberCount || 1} Members</div>
              </div>
            </div>
          </div>
          <p style="color: var(--text-secondary); max-width: 600px;">${DOM.escapeHTML(comm.description || 'No description provided.')}</p>
        </div>
        
        <div style="padding: var(--space-6); display: flex; flex-direction: column; gap: var(--space-4); overflow-y: auto; flex: 1;">
          <div style="display: flex; justify-content: space-between; align-items: center;">
            <h3 style="font-size: var(--font-lg);">Groups</h3>
            <button class="btn btn-primary btn-sm" onclick="window.Pages.Communities.showAddGroupModal('${comm.id}')">Add Group</button>
          </div>
          
          <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: var(--space-4);">
      `;
      
      if (comm.announcementGroupId) {
        html += `
          <div class="card" style="border-color: var(--primary); background: var(--primary-subtle); cursor: pointer;" onclick="window.Router.navigate('/chats/${comm.announcementGroupId}')">
            <div style="display: flex; align-items: center; gap: var(--space-3); margin-bottom: var(--space-2);">
              <div style="width: 40px; height: 40px; border-radius: var(--radius-md); background: var(--primary); color: #fff; display: flex; align-items: center; justify-content: center; font-size: 20px;">📢</div>
              <div style="font-weight: 600; font-size: var(--font-md); color: var(--primary);">Announcements</div>
            </div>
            <p style="font-size: var(--font-sm); color: var(--text-secondary);">Only admins can post. All community members can read.</p>
          </div>
        `;
      }
      
      if (groups.length === 0) {
        html += `<div class="empty-state-text" style="grid-column: 1 / -1;">No groups added yet.</div>`;
      } else {
        html += groups.filter(g => g.id !== comm.announcementGroupId).map(group => `
          <div class="card" style="cursor: pointer;" onclick="window.Router.navigate('/chats/${group.id}')">
            <div style="display: flex; align-items: center; gap: var(--space-3); margin-bottom: var(--space-2);">
              ${Avatar.render(group.avatar, group.name, 'avatar-md')}
              <div style="font-weight: 600; font-size: var(--font-md);">${DOM.escapeHTML(group.name)}</div>
            </div>
            <p style="font-size: var(--font-sm); color: var(--text-secondary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
              ${DOM.escapeHTML(group.description || 'Tap to view group')}
            </p>
          </div>
        `).join('');
      }
      
      html += `</div></div>`;
      
      mainArea.innerHTML = html;
      
    } catch (e) {
      console.error(e);
      Toast.show('Error', 'Failed to load community details', 'error');
    }
  },

  showCreateModal() {
    Modal.show({
      title: 'Create Community',
      bodyHtml: `
        <div class="input-group" style="margin-bottom: var(--space-4);">
          <label>Community Name</label>
          <input type="text" id="comm-name" class="input" placeholder="E.g. Local Tech Meetup" required>
        </div>
        <div class="input-group">
          <label>Description (Optional)</label>
          <textarea id="comm-desc" class="input" placeholder="What is this community about?"></textarea>
        </div>
      `,
      buttons: [
        { text: 'Cancel', className: 'btn-ghost' },
        { 
          text: 'Create', 
          className: 'btn-primary',
          onClick: async () => {
            const name = document.getElementById('comm-name').value.trim();
            const description = document.getElementById('comm-desc').value.trim();
            
            if (!name) {
              Toast.show('Error', 'Name is required', 'error');
              return true; // Keep modal open
            }
            
            try {
              const res = await window.API.request('/communities', {
                method: 'POST',
                body: { name, description }
              });
              await this.loadCommunities();
              this.loadCommunity(res.community.id);
              Toast.show('Success', 'Community created!');
              return false; // Close modal
            } catch (e) {
              Toast.show('Error', e.message, 'error');
              return true;
            }
          }
        }
      ]
    });
  },
  
  showAddGroupModal(communityId) {
    Modal.show({
      title: 'Add Group to Community',
      bodyHtml: `
        <div class="input-group" style="margin-bottom: var(--space-4);">
          <label>Group Name</label>
          <input type="text" id="new-group-name" class="input" placeholder="E.g. General Discussion" required>
        </div>
      `,
      buttons: [
        { text: 'Cancel', className: 'btn-ghost' },
        { 
          text: 'Add Group', 
          className: 'btn-primary',
          onClick: async () => {
            const name = document.getElementById('new-group-name').value.trim();
            if (!name) return true;
            
            try {
              await window.API.request(`/communities/${communityId}/groups`, {
                method: 'POST',
                body: { name }
              });
              this.loadCommunity(communityId);
              Toast.show('Success', 'Group added to community!');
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
