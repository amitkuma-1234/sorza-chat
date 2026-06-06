window.Sidebar = {
  render(title, headerActions = '', searchPlaceholder = 'Search...', onSearch = null) {
    const searchHtml = searchPlaceholder ? `
      <div class="sidebar-search">
        <div class="search-box">
          <span class="search-icon">🔍</span>
          <input type="text" class="input" placeholder="${searchPlaceholder}" id="sidebar-search-input">
        </div>
      </div>
    ` : '';

    return `
      <div class="sidebar-panel">
        <div class="sidebar-header">
          <h2>${title}</h2>
          <div class="sidebar-header-actions">
            ${headerActions}
          </div>
        </div>
        ${searchHtml}
        <div class="sidebar-list" id="sidebar-list">
          <!-- Content injected here -->
        </div>
      </div>
    `;
  },

  setupSearch(onSearch) {
    const input = document.getElementById('sidebar-search-input');
    if (input && onSearch) {
      input.addEventListener('input', (e) => {
        onSearch(e.target.value);
      });
    }
  },

  renderEmpty(message, icon = '💬') {
    return `
      <div class="empty-state">
        <div class="empty-state-icon">${icon}</div>
        <div class="empty-state-text">${message}</div>
      </div>
    `;
  },

  renderLoading() {
    return `
      <div class="loading-state">
        <div class="spinner"></div>
      </div>
    `;
  }
};
