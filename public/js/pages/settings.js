window.Pages = window.Pages || {};

window.Pages.Settings = {
  activeTab: 'profile',
  
  render() {
    return `
      <div class="app-layout" id="settings-layout">
        ${Header.renderNavRail()}
        
        <div class="settings-container">
          <div class="settings-nav">
            <div class="settings-nav-header">
              <h2>Settings</h2>
            </div>
            <div class="settings-nav-list">
              <button class="settings-nav-item active" onclick="window.Pages.Settings.switchTab('profile', this)">
                <span class="settings-nav-icon">👤</span> Profile
              </button>
              <button class="settings-nav-item" onclick="window.Pages.Settings.switchTab('account', this)">
                <span class="settings-nav-icon">🔐</span> Account
              </button>
              <button class="settings-nav-item" onclick="window.Pages.Settings.switchTab('privacy', this)">
                <span class="settings-nav-icon">🛡️</span> Privacy
              </button>
              <button class="settings-nav-item" onclick="window.Pages.Settings.switchTab('appearance', this)">
                <span class="settings-nav-icon">🎨</span> Appearance
              </button>
              <button class="settings-nav-item danger" style="margin-top: auto;" onclick="window.Auth.logout()">
                <span class="settings-nav-icon">🚪</span> Logout
              </button>
            </div>
          </div>
          
          <div class="settings-content">
            <!-- Profile Section -->
            <div id="settings-profile" class="settings-section active">
              <div class="settings-section-title">Profile Settings</div>
              
              <div class="profile-edit-header">
                <div class="avatar-upload" onclick="document.getElementById('avatar-upload-input').click()">
                  <div id="settings-avatar-container"></div>
                  <div class="avatar-upload-overlay">
                    <div class="avatar-upload-icon">📷</div>
                    Change
                  </div>
                </div>
                <input type="file" id="avatar-upload-input" accept="image/*" style="display:none" onchange="window.Pages.Settings.uploadAvatar(event)">
              </div>
              
              <div class="settings-form">
                <div class="input-group">
                  <label>Full Name</label>
                  <input type="text" id="profile-name" class="input">
                </div>
                <div class="input-group">
                  <label>Username</label>
                  <input type="text" id="profile-username" class="input" disabled>
                  <div style="font-size: 12px; color: var(--text-tertiary);">Usernames cannot be changed</div>
                </div>
                <div class="input-group">
                  <label>Bio</label>
                  <textarea id="profile-bio" class="input" placeholder="A little about yourself..."></textarea>
                </div>
                <button class="btn btn-primary" style="align-self: flex-start; margin-top: 8px;" onclick="window.Pages.Settings.saveProfile(this)">Save Changes</button>
              </div>
            </div>
            
            <!-- Account Section -->
            <div id="settings-account" class="settings-section">
              <div class="settings-section-title">Account Security</div>
              
              <div class="settings-list">
                <div class="settings-list-item">
                  <div class="settings-list-info">
                    <div class="settings-list-title">Email Address</div>
                    <div class="settings-list-desc" id="settings-email-display"></div>
                  </div>
                  <div class="settings-list-control">
                    <button class="btn btn-secondary btn-sm" onclick="window.Pages.Settings.showChangeEmailModal()">Change</button>
                  </div>
                </div>
                <div class="settings-list-item">
                  <div class="settings-list-info">
                    <div class="settings-list-title">Password</div>
                    <div class="settings-list-desc">Last changed recently</div>
                  </div>
                  <div class="settings-list-control">
                    <button class="btn btn-secondary btn-sm" onclick="window.Pages.Settings.showChangePasswordModal()">Change</button>
                  </div>
                </div>
              </div>
              
              <div class="settings-list" style="border-color: rgba(239, 68, 68, 0.3);">
                <div class="settings-list-item">
                  <div class="settings-list-info">
                    <div class="settings-list-title" style="color: var(--danger);">Delete Account</div>
                    <div class="settings-list-desc">Permanently delete your account and all data.</div>
                  </div>
                  <div class="settings-list-control">
                    <button class="btn btn-danger btn-sm" onclick="window.Pages.Settings.showDeleteAccountModal()">Delete</button>
                  </div>
                </div>
              </div>
            </div>
            
            <!-- Privacy Section -->
            <div id="settings-privacy" class="settings-section">
              <div class="settings-section-title">Privacy Settings</div>
              
              <div class="settings-list">
                <div class="settings-list-item">
                  <div class="settings-list-info">
                    <div class="settings-list-title">Last Seen</div>
                    <div class="settings-list-desc">Who can see when you were last online</div>
                  </div>
                  <div class="settings-list-control">
                    <select id="privacy-lastseen" onchange="window.Pages.Settings.savePrivacySettings()">
                      <option value="everyone">Everyone</option>
                      <option value="contacts">My Contacts</option>
                      <option value="nobody">Nobody</option>
                    </select>
                  </div>
                </div>
                <div class="settings-list-item">
                  <div class="settings-list-info">
                    <div class="settings-list-title">Profile Photo</div>
                    <div class="settings-list-desc">Who can see your profile photo</div>
                  </div>
                  <div class="settings-list-control">
                    <select id="privacy-profile" onchange="window.Pages.Settings.savePrivacySettings()">
                      <option value="everyone">Everyone</option>
                      <option value="contacts">My Contacts</option>
                      <option value="nobody">Nobody</option>
                    </select>
                  </div>
                </div>
                <div class="settings-list-item">
                  <div class="settings-list-info">
                    <div class="settings-list-title">Read Receipts</div>
                    <div class="settings-list-desc">If turned off, you won't see read receipts from others.</div>
                  </div>
                  <div class="settings-list-control">
                    <label class="toggle">
                      <input type="checkbox" id="privacy-readreceipts" onchange="window.Pages.Settings.savePrivacySettings()">
                      <span class="toggle-slider"></span>
                    </label>
                  </div>
                </div>
              </div>
              
              <div class="settings-list">
                <div class="settings-list-item" style="cursor: pointer;" onclick="window.Pages.Settings.loadBlockedUsers()">
                  <div class="settings-list-info">
                    <div class="settings-list-title">Blocked Users</div>
                    <div class="settings-list-desc" id="blocked-users-count">Manage blocked contacts</div>
                  </div>
                  <div class="settings-list-control">
                    <span style="color: var(--text-tertiary);">→</span>
                  </div>
                </div>
              </div>
            </div>
            
            <!-- Appearance Section -->
            <div id="settings-appearance" class="settings-section">
              <div class="settings-section-title">Appearance</div>
              
              <div class="settings-list">
                <div class="settings-list-item">
                  <div class="settings-list-info">
                    <div class="settings-list-title">Theme</div>
                    <div class="settings-list-desc">Choose between light and dark mode</div>
                  </div>
                  <div class="settings-list-control" style="display: flex; gap: var(--space-2);">
                    <button class="btn btn-secondary btn-sm" id="theme-btn-light" onclick="window.Pages.Settings.setTheme('light')">Light</button>
                    <button class="btn btn-secondary btn-sm" id="theme-btn-dark" onclick="window.Pages.Settings.setTheme('dark')">Dark</button>
                  </div>
                </div>
              </div>
            </div>
            
          </div>
        </div>
      </div>
    `;
  },

  async init() {
    Header.updateActiveNav();
    this.populateData();
  },

  populateData() {
    const user = window.Store.state.user;
    const settings = window.Store.state.settings;
    if (!user) return;

    // Profile
    document.getElementById('settings-avatar-container').innerHTML = Avatar.render(user.avatar, user.fullName, 'avatar-xxl');
    document.getElementById('profile-name').value = user.fullName || '';
    document.getElementById('profile-username').value = user.username || '';
    document.getElementById('profile-bio').value = user.bio || '';

    // Account
    const emailDisplay = document.getElementById('settings-email-display');
    if (emailDisplay) emailDisplay.textContent = user.email || '';

    // Privacy
    const lastSeenSelect = document.getElementById('privacy-lastseen');
    if (lastSeenSelect) lastSeenSelect.value = settings.lastSeenPrivacy || 'everyone';
    
    const profileSelect = document.getElementById('privacy-profile');
    if (profileSelect) profileSelect.value = settings.profileVisibility || 'everyone';
    
    const readReceipts = document.getElementById('privacy-readreceipts');
    if (readReceipts) readReceipts.checked = settings.readReceipts == 1;

    // Appearance
    const theme = settings.theme || 'dark';
    document.getElementById('theme-btn-light')?.classList.toggle('btn-primary', theme === 'light');
    document.getElementById('theme-btn-light')?.classList.toggle('btn-secondary', theme !== 'light');
    document.getElementById('theme-btn-dark')?.classList.toggle('btn-primary', theme === 'dark');
    document.getElementById('theme-btn-dark')?.classList.toggle('btn-secondary', theme !== 'dark');
  },

  switchTab(tabId, btnElement) {
    this.activeTab = tabId;
    
    // Update nav classes
    DOM.getAll('.settings-nav-item').forEach(el => el.classList.remove('active'));
    if (btnElement) btnElement.classList.add('active');
    
    // Update sections
    DOM.getAll('.settings-section').forEach(el => el.classList.remove('active'));
    document.getElementById(`settings-${tabId}`)?.classList.add('active');
    
    // Mobile handling - could slide panels here if needed
  },

  async saveProfile(btn) {
    const fullName = document.getElementById('profile-name').value.trim();
    const bio = document.getElementById('profile-bio').value.trim();
    
    if (!fullName) {
      Toast.show('Error', 'Name is required', 'error');
      return;
    }

    const originalText = btn.textContent;
    btn.innerHTML = '<span class="spinner spinner-sm"></span>';
    btn.disabled = true;

    try {
      const res = await window.API.users.updateProfile({ fullName, bio });
      window.Store.updateUser(res.user);
      this.populateData(); // Refresh UI
      Toast.show('Success', 'Profile updated');
    } catch (e) {
      Toast.show('Error', e.message, 'error');
    } finally {
      btn.textContent = originalText;
      btn.disabled = false;
    }
  },

  async uploadAvatar(e) {
    const file = e.target.files[0];
    if (!file) return;
    
    const overlay = document.querySelector('.avatar-upload-overlay');
    overlay.innerHTML = '<div class="spinner"></div>';
    overlay.style.opacity = '1';

    try {
      const uploadRes = await window.API.upload.avatar(file);
      const res = await window.API.users.updateProfile({ avatar: uploadRes.url });
      
      window.Store.updateUser(res.user);
      this.populateData();
      Toast.show('Success', 'Profile photo updated');
    } catch (err) {
      Toast.show('Error', 'Failed to upload photo', 'error');
    } finally {
      overlay.innerHTML = '<div class="avatar-upload-icon">📷</div>Change';
      overlay.style.opacity = '';
      e.target.value = ''; // reset
    }
  },

  async savePrivacySettings() {
    const lastSeenPrivacy = document.getElementById('privacy-lastseen').value;
    const profileVisibility = document.getElementById('privacy-profile').value;
    const readReceipts = document.getElementById('privacy-readreceipts').checked ? 1 : 0;

    try {
      const res = await window.API.users.updateSettings({
        lastSeenPrivacy,
        profileVisibility,
        readReceipts
      });
      
      window.Store.set('settings', {
        ...window.Store.state.settings,
        ...res.settings
      });
      
      Toast.show('Success', 'Privacy settings saved');
    } catch (e) {
      Toast.show('Error', 'Failed to save settings', 'error');
    }
  },

  async setTheme(theme) {
    try {
      const res = await window.API.users.updateSettings({ theme });
      window.Store.set('settings', {
        ...window.Store.state.settings,
        theme: res.settings.theme
      });
      this.populateData();
    } catch (e) {
      Toast.show('Error', 'Failed to update theme', 'error');
    }
  },
  
  // --- Modals ---
  
  showChangePasswordModal() {
    Modal.show({
      title: 'Change Password',
      bodyHtml: `
        <div class="input-group" style="margin-bottom: var(--space-4);">
          <label>Current Password</label>
          <input type="password" id="current-pwd" class="input" required>
        </div>
        <div class="input-group" style="margin-bottom: var(--space-4);">
          <label>New Password</label>
          <input type="password" id="new-pwd" class="input" required>
        </div>
        <div class="input-group">
          <label>Confirm New Password</label>
          <input type="password" id="confirm-pwd" class="input" required>
        </div>
      `,
      buttons: [
        { text: 'Cancel', className: 'btn-ghost' },
        { 
          text: 'Update Password', 
          className: 'btn-primary',
          onClick: async () => {
            const currentPassword = document.getElementById('current-pwd').value;
            const newPassword = document.getElementById('new-pwd').value;
            const confirmPassword = document.getElementById('confirm-pwd').value;
            
            if (newPassword !== confirmPassword) {
              Toast.show('Error', 'New passwords do not match', 'error');
              return true;
            }
            
            if (Validators.passwordStrength(newPassword).score < 2) {
              Toast.show('Error', 'Please choose a stronger new password', 'error');
              return true;
            }
            
            try {
              await window.API.users.changePassword({ currentPassword, newPassword });
              Toast.show('Success', 'Password updated successfully');
              return false;
            } catch (e) {
              Toast.show('Error', e.message, 'error');
              return true;
            }
          }
        }
      ]
    });
  },
  
  async loadBlockedUsers() {
    try {
      const res = await window.API.users.getBlocked();
      const users = res.blockedUsers || [];
      
      Modal.show({
        title: 'Blocked Users',
        bodyHtml: `
          <div class="blocked-users-list">
            ${users.length === 0 ? '<div class="empty-state-text" style="text-align:center; padding:20px;">No blocked users</div>' : ''}
            ${users.map(u => `
              <div class="blocked-user-item" id="blocked-user-${u.id}">
                ${Avatar.render(u.avatar, u.fullName, 'avatar-sm')}
                <div class="blocked-user-info">
                  <div class="blocked-user-name">${DOM.escapeHTML(u.fullName)}</div>
                  <div class="blocked-user-date">Blocked ${Format.date(u.blockedAt)}</div>
                </div>
                <button class="btn btn-secondary btn-sm" onclick="window.Pages.Settings.unblockUser('${u.id}')">Unblock</button>
              </div>
            `).join('')}
          </div>
        `
      });
    } catch (e) {
      Toast.show('Error', 'Failed to load blocked users', 'error');
    }
  },
  
  async unblockUser(userId) {
    try {
      await window.API.users.unblock(userId);
      const el = document.getElementById(`blocked-user-${userId}`);
      if (el) el.remove();
      Toast.show('Success', 'User unblocked');
    } catch (e) {
      Toast.show('Error', e.message, 'error');
    }
  }
};
