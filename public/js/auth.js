window.Auth = {
  get token() {
    return localStorage.getItem('token');
  },

  set token(value) {
    if (value) {
      localStorage.setItem('token', value);
    } else {
      localStorage.removeItem('token');
    }
  },

  get isAuthenticated() {
    return !!this.token;
  },

  async init() {
    if (!this.isAuthenticated) return false;

    try {
      const data = await window.API.auth.getMe();
      if (data && data.user) {
        window.Store.set('user', data.user);
        window.Store.set('settings', {
          ...window.Store.state.settings,
          ...data.settings
        });
        
        // Init socket after successful auth restore
        if (window.SocketClient) {
          window.SocketClient.init();
        }
        
        return true;
      }
    } catch (err) {
      console.error('Auth initialization failed:', err);
      this.logout(false);
    }
    
    return false;
  },

  async login(email, password, rememberMe = false) {
    try {
      const data = await window.API.auth.login({ email, password });
      
      this.token = data.token;
      
      if (!rememberMe) {
        // Handle session-only storage if needed, but for simplicity
        // in this SPA we'll just use localStorage and rely on JWT expiry
      }

      window.Store.set('user', data.user);
      
      // Load user settings
      try {
        const settingsRes = await window.API.get('/users/settings');
        if (settingsRes && settingsRes.settings) {
          window.Store.set('settings', {
            ...window.Store.state.settings,
            ...settingsRes.settings
          });
        }
      } catch (e) {
        console.error('Failed to load settings on login', e);
      }
      
      // Init socket
      if (window.SocketClient) {
        window.SocketClient.init();
      }
      
      window.Router.navigate('/chats');
      return true;
    } catch (err) {
      throw err;
    }
  },

  async register(userData) {
    try {
      const data = await window.API.auth.register(userData);
      
      this.token = data.token;
      window.Store.set('user', data.user);
      
      // Init socket
      if (window.SocketClient) {
        window.SocketClient.init();
      }
      
      // First time user goes to chats (which will show onboarding)
      window.Router.navigate('/chats');
      
      // Trigger onboarding modal after short delay
      setTimeout(() => {
        if (window.Onboarding) {
          window.Onboarding.show();
        }
      }, 500);
      
      return true;
    } catch (err) {
      throw err;
    }
  },

  async logout(callApi = true) {
    if (callApi && this.isAuthenticated) {
      try {
        await window.API.auth.logout();
      } catch (err) {
        console.error('Logout API error (ignored):', err);
      }
    }
    
    this.token = null;
    window.Store.clear();
    
    if (window.SocketClient) {
      window.SocketClient.disconnect();
    }
    
    window.Router.navigate('/login');
  }
};
