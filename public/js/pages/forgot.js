window.Pages = window.Pages || {};

window.Pages.Forgot = {
  render() {
    return `
      <div class="auth-page">
        <div class="auth-card">
          <div class="auth-logo">
            <div class="auth-logo-icon">S</div>
            <div class="auth-logo-text">Sorza</div>
          </div>
          
          <div class="auth-title">
            <h2>Reset Password</h2>
            <p>We'll send you instructions to reset your password</p>
          </div>
          
          <form class="auth-form" id="forgot-form">
            <div class="input-group">
              <label for="email">Email address</label>
              <input type="email" id="email" class="input" placeholder="Enter your email" required>
              <div class="input-error" id="email-error"></div>
            </div>
            
            <button type="submit" class="btn btn-primary" id="forgot-btn">Send Reset Link</button>
          </form>
          
          <div class="auth-footer" style="margin-top: var(--space-8);">
            <a href="#" onclick="window.Router.navigate('/login')" style="display: inline-flex; align-items: center; gap: 8px;">
              <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
              Back to Login
            </a>
          </div>
        </div>
      </div>
    `;
  },

  async init() {
    const form = document.getElementById('forgot-form');
    const emailInput = document.getElementById('email');
    const submitBtn = document.getElementById('forgot-btn');

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      
      const email = emailInput.value.trim();
      if (!Validators.email(email)) {
        document.getElementById('email-error').textContent = 'Valid email required';
        emailInput.classList.add('error');
        return;
      }

      const originalText = submitBtn.textContent;
      submitBtn.innerHTML = '<span class="spinner spinner-sm" style="border-top-color: white;"></span> Sending...';
      submitBtn.disabled = true;

      try {
        await API.auth.forgotPassword({ email });
        
        // Transform form to success state
        form.innerHTML = `
          <div style="text-align: center; padding: var(--space-4) 0;">
            <div style="font-size: 48px; margin-bottom: var(--space-4);">✉️</div>
            <h3 style="margin-bottom: var(--space-2);">Check your email</h3>
            <p style="color: var(--text-tertiary); font-size: var(--font-sm);">
              We've sent password reset instructions to<br>
              <strong style="color: var(--text-primary);">${DOM.escapeHTML(email)}</strong>
            </p>
          </div>
        `;
      } catch (err) {
        Toast.show('Error', err.message, 'error');
        submitBtn.innerHTML = originalText;
        submitBtn.disabled = false;
      }
    });
  }
};
