window.Modal = {
  root: null,

  init() {
    this.root = document.getElementById('modal-root');
    if (!this.root) {
      this.root = document.createElement('div');
      this.root.id = 'modal-root';
      document.body.appendChild(this.root);
    }
  },

  show(options) {
    if (!this.root) this.init();

    const {
      title,
      content,
      bodyHtml,
      width = '480px',
      buttons = [],
      onClose = null,
      closeOnOverlay = true
    } = options;

    this.root.innerHTML = '';
    
    const overlay = DOM.create('div', 'modal-overlay');
    const modal = DOM.create('div', 'modal');
    modal.style.maxWidth = width;

    // Header
    const header = DOM.create('div', 'modal-header');
    header.innerHTML = `<h3>${DOM.escapeHTML(title || '')}</h3>`;
    const closeBtn = DOM.create('button', 'btn-icon');
    closeBtn.innerHTML = '&times;';
    closeBtn.style.fontSize = '24px';
    
    const closeModal = () => {
      overlay.style.animation = 'fadeIn 0.2s ease reverse forwards';
      modal.style.animation = 'scaleIn 0.2s ease reverse forwards';
      setTimeout(() => {
        if (this.root.contains(overlay)) {
          this.root.removeChild(overlay);
        }
        if (onClose) onClose();
      }, 200);
    };

    closeBtn.onclick = closeModal;
    header.appendChild(closeBtn);
    modal.appendChild(header);

    // Body
    const body = DOM.create('div', 'modal-body');
    if (content instanceof HTMLElement) {
      body.appendChild(content);
    } else if (bodyHtml) {
      body.innerHTML = bodyHtml;
    }
    modal.appendChild(body);

    // Footer
    if (buttons.length > 0) {
      const footer = DOM.create('div', 'modal-footer');
      buttons.forEach(btnOptions => {
        const btn = DOM.create('button', `btn ${btnOptions.className || 'btn-secondary'}`);
        btn.textContent = btnOptions.text;
        
        btn.onclick = async () => {
          if (btnOptions.onClick) {
            // Add loading state
            const originalText = btn.textContent;
            btn.innerHTML = '<span class="spinner spinner-sm"></span>';
            btn.disabled = true;
            
            try {
              const keepOpen = await btnOptions.onClick();
              if (!keepOpen) closeModal();
            } catch (err) {
              console.error('Modal button error:', err);
              btn.textContent = originalText;
              btn.disabled = false;
            }
          } else {
            closeModal();
          }
        };
        
        footer.appendChild(btn);
      });
      modal.appendChild(footer);
    }

    // Overlay click
    if (closeOnOverlay) {
      overlay.onclick = (e) => {
        if (e.target === overlay) closeModal();
      };
    }

    overlay.appendChild(modal);
    this.root.appendChild(overlay);

    return {
      close: closeModal,
      modalElement: modal,
      bodyElement: body
    };
  },
  
  closeAll() {
    if (this.root) {
      this.root.innerHTML = '';
    }
  }
};
