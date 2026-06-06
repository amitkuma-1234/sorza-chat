window.Router = {
  routes: {
    '/login': window.Pages?.Login,
    '/register': window.Pages?.Register,
    '/forgot': window.Pages?.Forgot,
    '/chats': window.Pages?.Chats,
    '/status': window.Pages?.Status,
    '/calls': window.Pages?.Calls,
    '/communities': window.Pages?.Communities,
    '/channels': window.Pages?.Channels,
    '/settings': window.Pages?.Settings,
  },
  
  currentPage: null,

  init() {
    // Intercept link clicks
    document.addEventListener('click', e => {
      if (e.target.tagName === 'A' && e.target.href.startsWith(window.location.origin)) {
        e.preventDefault();
        this.navigate(e.target.pathname);
      }
    });

    // Handle back/forward
    window.addEventListener('popstate', () => {
      this.handleRoute();
    });

    // Initial route
    this.handleRoute();
  },

  navigate(path) {
    if (window.location.pathname === path) return;
    window.history.pushState({}, '', path);
    this.handleRoute();
  },

  async handleRoute() {
    const path = window.location.pathname;
    
    // Auth check
    const isAuthPage = ['/login', '/register', '/forgot'].includes(path) || path === '/';
    const isAuthenticated = window.Auth.isAuthenticated;

    if (!isAuthenticated && !isAuthPage) {
      this.navigate('/login');
      return;
    }

    if (isAuthenticated && (isAuthPage || path === '/')) {
      this.navigate('/chats');
      return;
    }

    // Match route
    let match = null;
    let params = {};

    // Exact matches first
    if (this.routes[path]) {
      match = this.routes[path];
    } else {
      // Very basic dynamic routing for nested paths like /chats/:id
      const parts = path.split('/').filter(Boolean);
      if (parts.length > 0) {
        const baseRoute = '/' + parts[0];
        if (this.routes[baseRoute]) {
          match = this.routes[baseRoute];
          if (parts.length > 1) {
            params.id = parts[1];
          }
        }
      }
    }

    if (!match) {
      // 404 -> fallback to chats if auth'd, else login
      this.navigate(isAuthenticated ? '/chats' : '/login');
      return;
    }

    // Render page
    const appElement = document.getElementById('app');
    
    // Cleanup previous page
    if (this.currentPage && this.currentPage.destroy) {
      this.currentPage.destroy();
    }

    appElement.innerHTML = match.render();
    
    // Apply theme
    const theme = window.Store.state.settings?.theme || 'dark';
    document.documentElement.setAttribute('data-theme', theme);

    // Init page logic
    if (match.init) {
      try {
        await match.init(params);
      } catch (err) {
        console.error('Page init error:', err);
      }
    }

    this.currentPage = match;
  }
};
