window.DOM = {
  create(tag, className = '', children = []) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (typeof children === 'string') {
      el.innerHTML = children;
    } else if (Array.isArray(children)) {
      children.forEach(child => {
        if (child) el.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
      });
    } else if (children) {
      el.appendChild(children);
    }
    return el;
  },

  get(selector, parent = document) {
    return parent.querySelector(selector);
  },

  getAll(selector, parent = document) {
    return Array.from(parent.querySelectorAll(selector));
  },

  on(element, event, handler, options = false) {
    if (typeof element === 'string') {
      document.addEventListener(event, e => {
        const target = e.target.closest(element);
        if (target) handler.call(target, e, target);
      }, options);
    } else if (element) {
      element.addEventListener(event, handler, options);
    }
  },

  show(element) {
    if (element) element.style.display = '';
  },

  hide(element) {
    if (element) element.style.display = 'none';
  },

  toggle(element, condition) {
    if (!element) return;
    if (condition !== undefined) {
      element.style.display = condition ? '' : 'none';
    } else {
      element.style.display = element.style.display === 'none' ? '' : 'none';
    }
  },

  addClass(element, className) {
    if (element) element.classList.add(className);
  },

  removeClass(element, className) {
    if (element) element.classList.remove(className);
  },

  toggleClass(element, className, condition) {
    if (!element) return;
    if (condition !== undefined) {
      if (condition) element.classList.add(className);
      else element.classList.remove(className);
    } else {
      element.classList.toggle(className);
    }
  },

  clear(element) {
    if (element) element.innerHTML = '';
  },

  escapeHTML(str) {
    if (!str) return '';
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }
};
