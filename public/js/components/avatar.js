window.Avatar = {
  render(url, name, sizeClass = '', showOnline = false, isOnline = false) {
    const defaultColor = this.getColorForName(name || 'User');
    const initials = this.getInitials(name || '?');
    
    let content = '';
    if (url) {
      content = `<img src="${url}" alt="${DOM.escapeHTML(name || '')}" onerror="this.onerror=null; this.parentNode.innerHTML='<span class=\\'avatar-initials\\' style=\\'color:${defaultColor}\\'>${initials}</span>';">`;
    } else {
      content = `<span class="avatar-initials" style="color: ${defaultColor}">${initials}</span>`;
    }

    let onlineIndicator = '';
    if (showOnline && isOnline) {
      onlineIndicator = `<div class="online-dot"></div>`;
    }

    return `
      <div class="avatar ${sizeClass}">
        ${content}
        ${onlineIndicator}
      </div>
    `;
  },

  getInitials(name) {
    if (!name) return '?';
    const parts = name.trim().split(' ').filter(p => p.length > 0);
    if (parts.length === 0) return '?';
    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  },

  getColorForName(name) {
    if (!name) return '#94a3b8';
    
    // Nice vibrant colors
    const colors = [
      '#ef4444', '#f97316', '#f59e0b', '#84cc16', '#22c55e', '#10b981',
      '#14b8a6', '#06b6d4', '#0ea5e9', '#3b82f6', '#6366f1', '#8b5cf6',
      '#a855f7', '#d946ef', '#ec4899', '#f43f5e'
    ];
    
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
    
    const index = Math.abs(hash) % colors.length;
    return colors[index];
  }
};
