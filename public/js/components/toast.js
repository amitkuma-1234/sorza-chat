window.Toast = {
  container: null,

  init() {
    this.container = document.getElementById('toast-container');
    if (!this.container) {
      this.container = document.createElement('div');
      this.container.id = 'toast-container';
      this.container.style.cssText = `
        position: fixed;
        bottom: 24px;
        right: 24px;
        display: flex;
        flex-direction: column;
        gap: 12px;
        z-index: var(--z-toast);
        pointer-events: none;
      `;
      document.body.appendChild(this.container);
    }
  },

  show(title, message = '', type = 'info', options = {}) {
    if (!this.container) this.init();

    const { duration = 5000, onClick } = options;
    const toast = document.createElement('div');
    
    // Set appropriate icon
    let iconStr = 'ℹ️';
    if (type === 'success') iconStr = '✓';
    else if (type === 'error') iconStr = '✕';
    else if (type === 'warning') iconStr = '⚠️';

    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
      <div class="toast-icon">${iconStr}</div>
      <div class="toast-content">
        <div class="toast-title">${DOM.escapeHTML(title)}</div>
        ${message ? `<div class="toast-message">${DOM.escapeHTML(message)}</div>` : ''}
      </div>
      <button class="toast-close">&times;</button>
    `;

    if (onClick) {
      toast.style.cursor = 'pointer';
      toast.addEventListener('click', (e) => {
        if (!e.target.classList.contains('toast-close')) {
          onClick();
          this.hide(toast);
        }
      });
    }

    const closeBtn = toast.querySelector('.toast-close');
    closeBtn.addEventListener('click', () => this.hide(toast));

    this.container.appendChild(toast);

    if (duration > 0) {
      setTimeout(() => {
        this.hide(toast);
      }, duration);
    }
    
    return toast;
  },

  hide(toast) {
    if (!toast || !toast.parentNode) return;
    
    toast.style.animation = 'slideInRight 0.3s ease reverse forwards';
    toast.addEventListener('animationend', () => {
      if (toast.parentNode) {
        toast.parentNode.removeChild(toast);
      }
    });
  }
};

// Initialize early
document.addEventListener('DOMContentLoaded', () => {
  window.Toast.init();
});
