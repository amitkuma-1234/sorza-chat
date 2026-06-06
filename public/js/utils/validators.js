window.Validators = {
  email(email) {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
  },

  passwordStrength(password) {
    let score = 0;
    if (!password) return { score: 0, label: 'none', message: '' };
    
    if (password.length >= 8) score++;
    if (password.length >= 12) score++;
    if (/[A-Z]/.test(password)) score++;
    if (/[a-z]/.test(password)) score++;
    if (/[0-9]/.test(password)) score++;
    if (/[^A-Za-z0-9]/.test(password)) score++;

    if (score < 3) return { score: 1, label: 'weak', message: 'Weak' };
    if (score < 5) return { score: 2, label: 'fair', message: 'Fair' };
    if (score < 6) return { score: 3, label: 'good', message: 'Good' };
    return { score: 4, label: 'strong', message: 'Strong' };
  },

  username(username) {
    if (!username) return 'Username is required';
    if (username.length < 3) return 'Username must be at least 3 characters';
    if (username.length > 30) return 'Username must be at most 30 characters';
    if (!/^[a-zA-Z0-9_]+$/.test(username)) return 'Only letters, numbers, and underscores allowed';
    return null;
  },

  required(value, fieldName) {
    if (!value || (typeof value === 'string' && value.trim() === '')) {
      return `${fieldName} is required`;
    }
    return null;
  }
};
