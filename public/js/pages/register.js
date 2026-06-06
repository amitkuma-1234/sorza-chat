window.Pages = window.Pages || {};

window.Pages.Register = {
  render() {
    return `
      <div class="auth-page">
        <div class="auth-card" style="max-width: 500px;">
          <div class="auth-logo" style="margin-bottom: var(--space-4);">
            <div class="auth-logo-icon">S</div>
            <div class="auth-logo-text">Sorza</div>
          </div>
          
          <div class="auth-title">
            <h2>Create Account</h2>
            <p>Join Sorza to connect with your world</p>
          </div>
          
          <form class="auth-form" id="register-form">
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-4);">
              <div class="input-group">
                <label for="fullName">Full Name</label>
                <input type="text" id="fullName" class="input" placeholder="John Doe" required>
                <div class="input-error" id="fullName-error"></div>
              </div>
              <div class="input-group">
                <label for="username">Username</label>
                <div class="input-with-icon">
                  <span style="position: absolute; left: 12px; top: 50%; transform: translateY(-50%); color: var(--text-tertiary);">@</span>
                  <input type="text" id="username" class="input" style="padding-left: 32px;" placeholder="johndoe" required>
                </div>
                <div class="input-error" id="username-error"></div>
              </div>
            </div>
            
            <div class="input-group">
              <label for="email">Email</label>
              <input type="email" id="email" class="input" placeholder="john@example.com" required>
              <div class="input-error" id="email-error"></div>
            </div>
            
            <div class="input-group">
              <label for="password">Password</label>
              <div class="input-with-icon">
                <input type="password" id="password" class="input" placeholder="Create a strong password" required>
                <button type="button" class="toggle-password" onclick="DOM.togglePassword('password', this)">👁️</button>
              </div>
              <div class="password-strength">
                <div class="password-strength-bar">
                  <div class="password-strength-fill" id="pwd-strength-fill" style="width: 0;"></div>
                </div>
                <div class="password-strength-text" id="pwd-strength-text"></div>
              </div>
              <div class="input-error" id="password-error"></div>
            </div>

            <div class="input-group">
              <label for="confirmPassword">Confirm Password</label>
              <div class="input-with-icon">
                <input type="password" id="confirmPassword" class="input" placeholder="Re-enter your password" required>
                <button type="button" class="toggle-password" onclick="DOM.togglePassword('confirmPassword', this)">👁️</button>
              </div>
              <div class="input-error" id="confirmPassword-error"></div>
            </div>
            
            <button type="submit" class="btn btn-primary" id="register-btn" style="margin-top: var(--space-2);">Sign Up</button>
          </form>
          
          <div class="auth-divider">OR</div>
          
          <div class="auth-footer">
            Already have an account? <a href="#" onclick="window.Router.navigate('/login')">Log in</a>
          </div>
        </div>
      </div>
    `;
  },

  async init() {
    const form = document.getElementById('register-form');
    const fullNameInput = document.getElementById('fullName');
    const usernameInput = document.getElementById('username');
    const emailInput = document.getElementById('email');
    const passwordInput = document.getElementById('password');
    const confirmPasswordInput = document.getElementById('confirmPassword');
    const pwdFill = document.getElementById('pwd-strength-fill');
    const pwdText = document.getElementById('pwd-strength-text');
    const submitBtn = document.getElementById('register-btn');

    // Live password strength
    passwordInput.addEventListener('input', (e) => {
      const strength = Validators.passwordStrength(e.target.value);
      pwdFill.parentElement.parentElement.className = `password-strength strength-${strength.label}`;
      pwdText.textContent = strength.message;
    });

    // Username checker
    let usernameTimeout;
    usernameInput.addEventListener('input', (e) => {
      clearTimeout(usernameTimeout);
      const username = e.target.value.trim();
      const errorEl = document.getElementById('username-error');
      
      const valError = Validators.username(username);
      if (valError) {
        errorEl.textContent = valError;
        errorEl.style.color = 'var(--danger)';
        return;
      }
      
      errorEl.textContent = 'Checking...';
      errorEl.style.color = 'var(--text-tertiary)';
      
      usernameTimeout = setTimeout(async () => {
        try {
          const res = await API.auth.checkUsername(username);
          if (res.available) {
            errorEl.textContent = 'Username available';
            errorEl.style.color = 'var(--success)';
          } else {
            errorEl.textContent = 'Username is already taken';
            errorEl.style.color = 'var(--danger)';
          }
        } catch (err) {
          errorEl.textContent = '';
        }
      }, 500);
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      
      // Clear errors
      DOM.getAll('.input-error').forEach(el => el.textContent = '');
      DOM.getAll('.input').forEach(el => el.classList.remove('error'));
      
      const fullName = fullNameInput.value.trim();
      const username = usernameInput.value.trim();
      const email = emailInput.value.trim();
      const password = passwordInput.value;
      const confirmPassword = confirmPasswordInput.value;
      
      let isValid = true;
      
      if (!fullName) {
        document.getElementById('fullName-error').textContent = 'Name is required';
        fullNameInput.classList.add('error');
        isValid = false;
      }
      
      const userErr = Validators.username(username);
      if (userErr) {
        document.getElementById('username-error').textContent = userErr;
        document.getElementById('username-error').style.color = 'var(--danger)';
        usernameInput.classList.add('error');
        isValid = false;
      }
      
      if (!Validators.email(email)) {
        document.getElementById('email-error').textContent = 'Valid email is required';
        emailInput.classList.add('error');
        isValid = false;
      }
      
      if (Validators.passwordStrength(password).score < 2) {
        document.getElementById('password-error').textContent = 'Please choose a stronger password';
        passwordInput.classList.add('error');
        isValid = false;
      }

      if (password !== confirmPassword) {
        document.getElementById('confirmPassword-error').textContent = 'Passwords do not match';
        confirmPasswordInput.classList.add('error');
        isValid = false;
      }
      
      if (!isValid) return;

      const originalText = submitBtn.textContent;
      submitBtn.innerHTML = '<span class="spinner spinner-sm" style="border-top-color: white;"></span> Creating account...';
      submitBtn.disabled = true;

      try {
        await Auth.register({ fullName, username, email, password, confirmPassword });
        // Navigation handled in Auth.register
      } catch (err) {
        Toast.show('Registration Failed', err.message, 'error');
        submitBtn.innerHTML = originalText;
        submitBtn.disabled = false;
      }
    });
  }
};
