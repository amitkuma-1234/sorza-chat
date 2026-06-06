window.Pages = window.Pages || {};

window.Pages.Login = {
  render() {
    return `
      <div class="auth-page">
        <div class="auth-card">
          <div class="auth-logo">
            <div class="auth-logo-icon">S</div>
            <div class="auth-logo-text">Sorza</div>
          </div>
          
          <div class="auth-title">
            <h2>Welcome back</h2>
            <p>Enter your details to access your account</p>
          </div>
          
          <form class="auth-form" id="login-form">
            <div class="input-group">
              <label for="email">Email</label>
              <input type="email" id="email" class="input" placeholder="Enter your email" required>
              <div class="input-error" id="email-error"></div>
            </div>
            
            <div class="input-group">
              <div style="display: flex; justify-content: space-between; align-items: center;">
                <label for="password">Password</label>
                <a href="#" onclick="window.Router.navigate('/forgot')" style="font-size: var(--font-xs);">Forgot password?</a>
              </div>
              <div class="input-with-icon">
                <input type="password" id="password" class="input" placeholder="Enter your password" required>
                <button type="button" class="toggle-password" onclick="DOM.togglePassword('password', this)">👁️</button>
              </div>
              <div class="input-error" id="password-error"></div>
            </div>
            
            <button type="submit" class="btn btn-primary" id="login-btn">Log In</button>
          </form>
          
          <div class="auth-divider">OR</div>
          
          <div class="auth-footer">
            Don't have an account? <a href="#" onclick="window.Router.navigate('/register')">Sign up</a>
          </div>
        </div>
      </div>
    `;
  },

  async init() {
    DOM.togglePassword = (inputId, btn) => {
      const input = document.getElementById(inputId);
      if (input.type === 'password') {
        input.type = 'text';
        btn.innerHTML = '🙈';
      } else {
        input.type = 'password';
        btn.innerHTML = '👁️';
      }
    };

    const form = document.getElementById('login-form');
    const emailInput = document.getElementById('email');
    const passwordInput = document.getElementById('password');
    const emailError = document.getElementById('email-error');
    const passwordError = document.getElementById('password-error');
    const submitBtn = document.getElementById('login-btn');

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      
      // Reset errors
      emailError.textContent = '';
      passwordError.textContent = '';
      emailInput.classList.remove('error');
      passwordInput.classList.remove('error');
      
      const email = emailInput.value.trim();
      const password = passwordInput.value;
      
      let isValid = true;
      if (!Validators.email(email)) {
        emailError.textContent = 'Please enter a valid email address';
        emailInput.classList.add('error');
        isValid = false;
      }
      if (!password) {
        passwordError.textContent = 'Password is required';
        passwordInput.classList.add('error');
        isValid = false;
      }
      
      if (!isValid) return;

      const originalText = submitBtn.textContent;
      submitBtn.innerHTML = '<span class="spinner spinner-sm" style="border-top-color: white;"></span> Logging in...';
      submitBtn.disabled = true;

      try {
        await Auth.login(email, password);
        // Navigation handled in Auth.login
      } catch (err) {
        Toast.show('Login Failed', err.message, 'error');
        submitBtn.innerHTML = originalText;
        submitBtn.disabled = false;
      }
    });
  }
};
