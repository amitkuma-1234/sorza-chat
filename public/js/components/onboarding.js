window.Onboarding = {
  show() {
    Modal.show({
      title: 'Welcome to Sorza! 👋',
      width: '500px',
      bodyHtml: `
        <div style="text-align: center; padding: 20px 0;">
          <div style="font-size: 64px; margin-bottom: 20px;">🚀</div>
          <h2 style="margin-bottom: 12px; font-size: 24px;">Your Premium Messaging Experience</h2>
          <p style="color: var(--text-secondary); margin-bottom: 24px; line-height: 1.6;">
            We're thrilled to have you here. Let's get you set up so you can start connecting with friends, family, and colleagues.
          </p>
          
          <div style="display: flex; flex-direction: column; gap: 16px; text-align: left; background: var(--bg-surface); padding: 20px; border-radius: var(--radius-lg); border: 1px solid var(--border-primary);">
            <div style="display: flex; gap: 16px; align-items: flex-start;">
              <div style="font-size: 24px;">👤</div>
              <div>
                <strong style="display: block; margin-bottom: 4px;">Complete your profile</strong>
                <span style="font-size: 14px; color: var(--text-secondary);">Add a profile picture and bio in Settings so people know it's you.</span>
              </div>
            </div>
            
            <div style="display: flex; gap: 16px; align-items: flex-start;">
              <div style="font-size: 24px;">🔍</div>
              <div>
                <strong style="display: block; margin-bottom: 4px;">Find friends</strong>
                <span style="font-size: 14px; color: var(--text-secondary);">Use the search bar to find people by their username or email.</span>
              </div>
            </div>
            
            <div style="display: flex; gap: 16px; align-items: flex-start;">
              <div style="font-size: 24px;">📞</div>
              <div>
                <strong style="display: block; margin-bottom: 4px;">Crystal clear calls</strong>
                <span style="font-size: 14px; color: var(--text-secondary);">Start high-quality voice and video calls with a single tap.</span>
              </div>
            </div>
          </div>
        </div>
      `,
      buttons: [
        {
          text: 'Let\'s Go!',
          className: 'btn-primary',
          onClick: () => {
            // Setup profile avatar shortcut
            if (!window.Store.state.user?.avatar) {
              setTimeout(() => {
                window.Router.navigate('/settings');
                Toast.show('Profile Setup', 'Let\'s start by uploading a nice profile picture!', 'info');
              }, 300);
            }
          }
        }
      ]
    });
  }
};
