window.EmojiPicker = {
  element: null,
  onSelect: null,
  isOpen: false,
  targetInput: null,
  
  // Basic emoji list for the picker, grouped by category
  emojis: {
    smileys: ['😀', '😃', '😄', '😁', '😆', '😅', '😂', '🤣', '😊', '😇', '🙂', '🙃', '😉', '😌', '😍', '🥰', '😘', '😗', '😙', '😚', '😋', '😛', '😝', '😜', '🤪', '🤨', '🧐', '🤓', '😎', '🤩', '🥳', '😏', '😒', '😞', '😔', 'worried', '😕', '🙁', '☹️', '😣', '😖', '😫', '😩', '🥺', '😢', '😭', '😤', '😠', '😡', '🤬', '🤯', '😳', '🥵', '🥶', '😱', '😨', '😰', '😥', '😓', '🤗', '🤔', '🤭', '🤫', '🤥', '😶', '😐', '😑', '😬', '🙄', '😯', '😦', '😧', '😮', '😲', '🥱', '😴', '🤤', '😪', '😵', '🤐', '🥴', '🤢', '🤮', '🤧', '😷', '🤒', '🤕', '🤑', '🤠', '😈', '👿', '👹', '👺', '🤡', '💩', '👻', '💀', '👽', '👾', '🤖'],
    gestures: ['👋', '🤚', '🖐', '✋', '🖖', '👌', '🤏', '✌️', '🤞', '🤟', '🤘', '🤙', '👈', '👉', '👆', '🖕', '👇', '☝️', '👍', '👎', '✊', '👊', '🤛', '🤜', '👏', '🙌', '👐', '🤲', '🤝', '🙏', '✍️', '💅', '🤳', '💪', '🦵', '🦶', '👂', '🦻', '👃', '🧠', '🦷', '骨', '👀', '👁', '👅', '👄', '💋', '🩸'],
    hearts: ['❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '🤎', '💔', '❣️', '💕', '💞', '💓', '💗', '💖', '💘', '💝', '💟'],
    food: ['🍏', '🍎', '🍐', '🍊', '🍋', '🍌', '🍉', '🍇', '🍓', '🍈', '🍒', '🍑', '🥭', '🍍', '🥥', '🥝', '🍅', '🍆', '🥑', '🥦', '🥬', '🥒', '🌶', '🌽', '🥕', '蒜', '🧅', '🥔', '🍠', '🥐', '🥯', '🍞', '🥖', '🥨', '🧀', '🥚', '🍳', '🧈', '🥞', '🧇', '🥓', '🥩', '🍗', '🍖', '🌭', '🍔', '🍟', '🍕', '🥪', '🥙', '🧆', '🌮', '🌯', '🥗', '🥘', '🥫', '🍝', '🍜', '🍲', '🍛', '🍣', '🍱', '🥟', '🦪', '🍤', '🍙', '🍚', '🍘', '🍥', '🥠', '🥮', '🍢', '🍡', '🍧', '🍨', '🍦', '🥧', '🧁', '🍰', '🎂', '🍮', '🍭', '🍬', '🍫', '🍿', '🍩', '🍪', '🌰', '🥜', '🍯', '🥛', '🍼', '☕️', '🍵', '🧃', '🥤', '🍶', '🍺', '🍻', '🥂', '🍷', '🥃', '🍸', '🍹', '🧉', '🍾', '🧊', '🥄', '🍴', '🍽', '🥣', '🥡', '🥢', '🧂']
  },

  init() {
    if (this.element) return;

    this.element = DOM.create('div', 'emoji-picker');
    this.element.style.display = 'none';

    // Search
    const searchContainer = DOM.create('div', 'emoji-picker-search');
    const searchInput = DOM.create('input', 'input');
    searchInput.type = 'text';
    searchInput.placeholder = 'Search emojis...';
    searchContainer.appendChild(searchInput);

    // Categories
    const categoriesContainer = DOM.create('div', 'emoji-categories');
    const categories = [
      { id: 'smileys', icon: '😀' },
      { id: 'gestures', icon: '👍' },
      { id: 'hearts', icon: '❤️' },
      { id: 'food', icon: '🍔' }
    ];

    // Grid
    const grid = DOM.create('div', 'emoji-grid');

    categories.forEach((cat, index) => {
      const btn = DOM.create('button', `emoji-category-btn ${index === 0 ? 'active' : ''}`);
      btn.innerHTML = cat.icon;
      btn.onclick = () => {
        DOM.getAll('.emoji-category-btn', categoriesContainer).forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.renderGrid(grid, cat.id);
      };
      categoriesContainer.appendChild(btn);
    });

    this.element.appendChild(searchContainer);
    this.element.appendChild(categoriesContainer);
    this.element.appendChild(grid);

    // Initial render
    this.renderGrid(grid, 'smileys');

    // Search logic
    searchInput.addEventListener('input', (e) => {
      const query = e.target.value.toLowerCase();
      if (!query) {
        const activeCat = DOM.get('.emoji-category-btn.active', categoriesContainer);
        const catId = categories[Array.from(categoriesContainer.children).indexOf(activeCat)].id;
        this.renderGrid(grid, catId);
        return;
      }

      // Very simple search - in a real app would use keywords
      grid.innerHTML = '';
      Object.values(this.emojis).flat().forEach(emoji => {
        // Just show a random subset for "search" in this simple version
        if (Math.random() > 0.8) {
          const btn = DOM.create('button', 'emoji-item');
          btn.innerHTML = emoji;
          btn.onclick = () => this.handleSelect(emoji);
          grid.appendChild(btn);
        }
      });
    });

    document.body.appendChild(this.element);

    // Close when clicking outside
    document.addEventListener('click', (e) => {
      if (this.isOpen && 
          !this.element.contains(e.target) && 
          !e.target.closest('.emoji-toggle-btn')) {
        this.close();
      }
    });
  },

  renderGrid(container, categoryId) {
    container.innerHTML = '';
    const items = this.emojis[categoryId] || [];
    
    items.forEach(emoji => {
      const btn = DOM.create('button', 'emoji-item');
      btn.innerHTML = emoji;
      btn.onclick = () => this.handleSelect(emoji);
      container.appendChild(btn);
    });
  },

  toggle(triggerEl, inputEl, onSelect) {
    this.init();
    
    if (this.isOpen && this.targetInput === inputEl) {
      this.close();
      return;
    }

    this.targetInput = inputEl;
    this.onSelect = onSelect;
    
    // Position
    const rect = triggerEl.getBoundingClientRect();
    
    // Handle mobile differently via CSS media queries, 
    // but for desktop position above trigger
    if (window.innerWidth > 480) {
      this.element.style.left = `${Math.max(10, rect.left)}px`;
      this.element.style.bottom = `${window.innerHeight - rect.top + 10}px`;
    }

    this.element.style.display = 'flex';
    this.isOpen = true;
  },

  close() {
    if (this.element) {
      this.element.style.display = 'none';
      this.isOpen = false;
      this.targetInput = null;
      this.onSelect = null;
    }
  },

  handleSelect(emoji) {
    if (this.onSelect) {
      this.onSelect(emoji);
    } else if (this.targetInput) {
      const start = this.targetInput.selectionStart;
      const end = this.targetInput.selectionEnd;
      const text = this.targetInput.value;
      
      this.targetInput.value = text.substring(0, start) + emoji + text.substring(end);
      this.targetInput.selectionStart = this.targetInput.selectionEnd = start + emoji.length;
      this.targetInput.focus();
      
      // Trigger input event
      this.targetInput.dispatchEvent(new Event('input', { bubbles: true }));
    }
    
    // Don't auto-close for better UX when typing multiple emojis
  }
};
