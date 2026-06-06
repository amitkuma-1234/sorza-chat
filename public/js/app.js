// Main Application Entry Point

document.addEventListener('DOMContentLoaded', async () => {
  // Initialize utility components
  window.Toast.init();
  window.Modal.init();
  window.EmojiPicker.init();
  
  // Set default theme early to avoid flash
  const localSettings = localStorage.getItem('sorza_settings');
  if (localSettings) {
    try {
      const parsed = JSON.parse(localSettings);
      if (parsed.theme) {
        document.documentElement.setAttribute('data-theme', parsed.theme);
      }
    } catch (e) {}
  }

  // Attempt to restore session
  let restored = false;
  try {
    restored = await window.Auth.init();
  } catch (err) {
    console.error('Session validation failed:', err);
  }
  
  if (restored) {
    const user = window.Store.state.user;
    const settings = window.Store.state.settings;
    if (settings && settings.theme) {
      document.documentElement.setAttribute('data-theme', settings.theme);
    }
    
    // Show onboarding for new users (if no avatar)
    if (user && !user.avatar && window.location.pathname !== '/settings') {
      setTimeout(() => {
        if (window.Onboarding) window.Onboarding.show();
      }, 1000);
    }
  }

  // Initialize Router
  window.Router.init();
});

// Global error handler for unhandled promises
window.addEventListener('unhandledrejection', event => {
  console.error('Unhandled promise rejection:', event.reason);
  // Don't show toast for every network error, API class handles common ones
  if (event.reason && event.reason.name !== 'TypeError') {
     // window.Toast.show('Error', 'An unexpected error occurred.', 'error');
  }
});
