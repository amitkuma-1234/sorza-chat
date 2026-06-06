window.API = {
  baseUrl: '/api',

  async request(endpoint, options = {}) {
    const url = `${this.baseUrl}${endpoint}`;
    
    // Setup headers
    const headers = {
      'Content-Type': 'application/json',
      ...options.headers
    };

    // Add auth token if available
    const token = localStorage.getItem('token');
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    // Handle FormData (don't set Content-Type, let browser do it)
    if (options.body instanceof FormData) {
      delete headers['Content-Type'];
    } else if (options.body && typeof options.body === 'object') {
      options.body = JSON.stringify(options.body);
    }

    const config = {
      ...options,
      headers
    };

    try {
      const response = await fetch(url, config);
      
      // Handle unauthorized (token expired/invalid)
      if (response.status === 401 && endpoint !== '/auth/login') {
        window.Auth?.logout(false);
        throw new Error('Session expired. Please login again.');
      }

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(data?.error || `Request failed with status ${response.status}`);
      }

      return data;
    } catch (err) {
      console.error(`API Error [${options.method || 'GET'} ${endpoint}]:`, err);
      throw err;
    }
  },

  get(endpoint, options = {}) {
    return this.request(endpoint, { ...options, method: 'GET' });
  },

  post(endpoint, body, options = {}) {
    return this.request(endpoint, { ...options, method: 'POST', body });
  },

  put(endpoint, body, options = {}) {
    return this.request(endpoint, { ...options, method: 'PUT', body });
  },

  delete(endpoint, options = {}) {
    return this.request(endpoint, { ...options, method: 'DELETE' });
  },

  // Specific API modules
  auth: {
    register: (data) => window.API.post('/auth/register', data),
    login: (data) => window.API.post('/auth/login', data),
    logout: () => window.API.post('/auth/logout'),
    forgotPassword: (data) => window.API.post('/auth/forgot-password', data),
    resetPassword: (data) => window.API.post('/auth/reset-password', data),
    getMe: () => window.API.get('/auth/me'),
    checkUsername: (username) => window.API.get(`/auth/check-username/${username}`),
    checkEmail: (email) => window.API.get(`/auth/check-email/${email}`)
  },

  users: {
    search: (query) => window.API.get(`/users/search?q=${encodeURIComponent(query)}`),
    getProfile: (id) => window.API.get(`/users/${id}`),
    updateProfile: (data) => window.API.put('/users/profile', data),
    updateSettings: (data) => window.API.put('/users/settings', data),
    changePassword: (data) => window.API.put('/users/password', data),
    changeEmail: (data) => window.API.put('/users/email', data),
    block: (id) => window.API.post(`/users/block/${id}`),
    unblock: (id) => window.API.delete(`/users/block/${id}`),
    getBlocked: () => window.API.get('/users/blocked')
  },

  chats: {
    list: () => window.API.get('/chats'),
    create: (userId) => window.API.post('/chats', { userId }),
    getMessages: (chatId, before = null) => {
      let url = `/chats/${chatId}/messages`;
      if (before) url += `?before=${before}`;
      return window.API.get(url);
    },
    sendMessage: (chatId, data) => window.API.post(`/chats/${chatId}/messages`, data),
    editMessage: (messageId, content) => window.API.put(`/chats/messages/${messageId}`, { content }),
    deleteMessage: (messageId) => window.API.delete(`/chats/messages/${messageId}`),
    reactMessage: (messageId, emoji) => window.API.post(`/chats/messages/${messageId}/react`, { emoji }),
    unreactMessage: (messageId) => window.API.delete(`/chats/messages/${messageId}/react`),
    pinMessage: (messageId) => window.API.put(`/chats/messages/${messageId}/pin`),
    starMessage: (messageId) => window.API.put(`/chats/messages/${messageId}/star`),
    forwardMessage: (messageId, chatIds) => window.API.post(`/chats/messages/${messageId}/forward`, { chatIds }),
    search: (chatId, query) => window.API.get(`/chats/${chatId}/search?q=${encodeURIComponent(query)}`),
    getParticipants: (chatId) => window.API.get(`/chats/${chatId}/participants`)
  },

  calls: {
    list: () => window.API.get('/calls'),
    create: (data) => window.API.post('/calls', data),
    update: (id, data) => window.API.put(`/calls/${id}`, data)
  },

  groups: {
    create: (data) => window.API.post('/groups', data),
    get: (id) => window.API.get(`/groups/${id}`),
    update: (id, data) => window.API.put(`/groups/${id}`, data),
    delete: (id) => window.API.delete(`/groups/${id}`),
    addMembers: (id, userIds) => window.API.post(`/groups/${id}/members`, { userIds }),
    removeMember: (id, userId) => window.API.delete(`/groups/${id}/members/${userId}`),
    changeRole: (id, userId, role) => window.API.put(`/groups/${id}/members/${userId}/role`, { role }),
    createPoll: (id, data) => window.API.post(`/groups/${id}/polls`, data),
    votePoll: (id, optionId) => window.API.post(`/groups/polls/${id}/vote`, { optionId })
  },

  upload: {
    file: (file, type) => {
      const formData = new FormData();
      formData.append('file', file);
      return window.API.post('/upload', formData);
    },
    avatar: (file) => {
      const formData = new FormData();
      formData.append('avatar', file);
      return window.API.post('/upload/avatar', formData);
    }
  }
};
