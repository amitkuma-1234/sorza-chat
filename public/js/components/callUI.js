window.CallUI = {
  currentCall: null,
  peerConnection: null,
  localStream: null,
  remoteStream: null,
  timerInterval: null,
  callDuration: 0,
  isMuted: false,
  isVideoOff: false,
  iceCandidateQueue: [],
  
  config: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' }
    ]
  },

  async startCall(targetUserId, targetName, targetAvatar, type = 'video', chatId = null, isGroup = false) {
    try {
      // 1. Create call on server
      const res = await window.API.calls.create({
        type,
        participantIds: Array.isArray(targetUserId) ? targetUserId : [targetUserId],
        chatId,
        isGroup
      });
      
      this.currentCall = {
        id: res.callId,
        type,
        isCaller: true,
        targetUserId: Array.isArray(targetUserId) ? targetUserId[0] : targetUserId,
        targetName,
        targetAvatar,
        status: 'calling',
        isGroup
      };

      // 2. Setup UI
      this.showCallUI();
      
      // 3. Get User Media
      await this.setupLocalMedia(type);
      
      // 4. Signal initiation via socket
      window.SocketClient.emit('call:initiate', {
        callId: res.callId,
        targetUserIds: Array.isArray(targetUserId) ? targetUserId : [targetUserId],
        type,
        chatId,
        isGroup
      });

    } catch (err) {
      console.error('Failed to start call:', err);
      Toast.show('Call Failed', 'Could not access camera/microphone or connect to server.', 'error');
      this.endCall(false);
    }
  },

  handleIncomingCall(data) {
    if (this.currentCall) {
      // Already in a call, busy
      window.SocketClient.emit('call:reject', { callId: data.callId });
      return;
    }

    this.currentCall = {
      id: data.callId,
      type: data.type,
      isCaller: false,
      targetUserId: data.callerId,
      targetName: data.callerName,
      targetAvatar: data.callerAvatar,
      status: 'ringing',
      isGroup: data.isGroup
    };

    // Show incoming modal
    this.showIncomingModal();
  },

  showIncomingModal() {
    const overlay = DOM.create('div', 'incoming-call-overlay');
    overlay.id = 'incoming-call-modal';
    
    overlay.innerHTML = `
      <div class="incoming-call-info">
        ${Avatar.render(this.currentCall.targetAvatar, this.currentCall.targetName, 'avatar-lg')}
        <div>
          <div class="incoming-call-name">${DOM.escapeHTML(this.currentCall.targetName)}</div>
          <div class="incoming-call-type">Incoming ${this.currentCall.type} call...</div>
        </div>
      </div>
      <div class="incoming-call-actions">
        <button class="call-control-btn end-call" onclick="window.CallUI.rejectCall()">
          <svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.42 19.42 0 0 1-3.33-2.67m-2.67-3.34a19.79 19.79 0 0 1-3.07-8.63A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91"></path><line x1="23" y1="1" x2="1" y2="23"></line></svg>
        </button>
        <button class="call-control-btn accept-call" onclick="window.CallUI.acceptCall()">
          <svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>
        </button>
      </div>
    `;

    document.body.appendChild(overlay);
  },

  async acceptCall() {
    const modal = document.getElementById('incoming-call-modal');
    if (modal) modal.remove();
    window.SocketClient.stopCallSound();

    this.currentCall.status = 'connecting';
    this.showCallUI();

    try {
      await this.setupLocalMedia(this.currentCall.type);
      window.SocketClient.emit('call:accept', { callId: this.currentCall.id });
    } catch (err) {
      console.error('Failed to accept call:', err);
      this.endCall(false);
    }
  },

  rejectCall() {
    const modal = document.getElementById('incoming-call-modal');
    if (modal) modal.remove();
    window.SocketClient.stopCallSound();

    if (this.currentCall) {
      window.SocketClient.emit('call:reject', { callId: this.currentCall.id });
      this.currentCall = null;
    }
  },

  async handleCallAccepted(data) {
    if (!this.currentCall || this.currentCall.id !== data.callId) return;
    
    this.currentCall.status = 'connected';
    this.startTimer();
    
    // We are caller, so we initiate WebRTC connection
    await this.setupPeerConnection();
    
    // Create offer
    try {
      const offer = await this.peerConnection.createOffer();
      await this.peerConnection.setLocalDescription(offer);
      
      window.SocketClient.emit('call:offer', {
        callId: this.currentCall.id,
        targetUserId: this.currentCall.targetUserId,
        offer
      });
    } catch (err) {
      console.error('Error creating offer:', err);
      this.endCall();
    }
  },

  handleCallRejected(data) {
    if (!this.currentCall || this.currentCall.id !== data.callId) return;
    Toast.show('Call Rejected', 'The user is busy or rejected the call.');
    this.endCall(false);
  },

  handleCallEnded(data) {
    if (!this.currentCall || this.currentCall.id !== data.callId) return;
    this.endCall(false);
  },

  async handleOffer(data) {
    if (!this.currentCall || this.currentCall.id !== data.callId) return;
    
    this.currentCall.status = 'connected';
    this.startTimer();
    
    await this.setupPeerConnection();
    
    try {
      await this.peerConnection.setRemoteDescription(new RTCSessionDescription(data.offer));
      this.processIceQueue();
      const answer = await this.peerConnection.createAnswer();
      await this.peerConnection.setLocalDescription(answer);
      
      window.SocketClient.emit('call:answer', {
        callId: this.currentCall.id,
        targetUserId: this.currentCall.targetUserId,
        answer
      });
    } catch (err) {
      console.error('Error handling offer:', err);
      this.endCall();
    }
  },

  async handleAnswer(data) {
    if (!this.currentCall || !this.peerConnection) return;
    try {
      await this.peerConnection.setRemoteDescription(new RTCSessionDescription(data.answer));
      this.processIceQueue();
    } catch (err) {
      console.error('Error handling answer:', err);
    }
  },

  async handleIceCandidate(data) {
    if (!this.currentCall) return;
    
    if (!this.peerConnection || !this.peerConnection.remoteDescription) {
      this.iceCandidateQueue.push(data.candidate);
      return;
    }
    
    try {
      await this.peerConnection.addIceCandidate(new RTCIceCandidate(data.candidate));
    } catch (err) {
      console.error('Error adding ICE candidate:', err);
    }
  },

  async processIceQueue() {
    if (!this.peerConnection || !this.peerConnection.remoteDescription) return;
    while (this.iceCandidateQueue.length > 0) {
      const candidate = this.iceCandidateQueue.shift();
      try {
        await this.peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (err) {
        console.error('Error processing queued ICE candidate:', err);
      }
    }
  },

  async setupLocalMedia(type) {
    const constraints = {
      audio: true,
      video: type === 'video' ? true : false
    };

    try {
      this.localStream = await navigator.mediaDevices.getUserMedia(constraints);
      
      const localVideo = document.getElementById('local-video-elem');
      if (localVideo) {
        localVideo.srcObject = this.localStream;
      }

      this.isVideoOff = type !== 'video';
      this.isMuted = false;
      this.updateControlButtons();
      
    } catch (err) {
      throw err;
    }
  },

  async setupPeerConnection() {
    this.peerConnection = new RTCPeerConnection(this.config);

    // Add local tracks
    this.localStream.getTracks().forEach(track => {
      this.peerConnection.addTrack(track, this.localStream);
    });

    // Handle ICE candidates
    this.peerConnection.onicecandidate = (event) => {
      if (event.candidate) {
        window.SocketClient.emit('call:ice-candidate', {
          callId: this.currentCall.id,
          targetUserId: this.currentCall.targetUserId,
          candidate: event.candidate
        });
      }
    };

    // Handle remote stream
    this.peerConnection.ontrack = (event) => {
      const remoteVideo = document.getElementById('remote-video-elem');
      const avatarOverlay = document.getElementById('call-avatar-overlay');
      
      if (remoteVideo && event.streams[0]) {
        this.remoteStream = event.streams[0];
        remoteVideo.srcObject = this.remoteStream;
        
        // Check if receiving video
        const hasVideo = this.remoteStream.getVideoTracks().length > 0;
        if (hasVideo && avatarOverlay) {
          avatarOverlay.style.display = 'none';
        }
        
        // Listen for track changes (mute/video off)
        this.remoteStream.getVideoTracks().forEach(track => {
          track.onmute = () => { if (avatarOverlay) avatarOverlay.style.display = 'flex'; };
          track.onunmute = () => { if (avatarOverlay) avatarOverlay.style.display = 'none'; };
        });
      }
    };

    this.peerConnection.oniceconnectionstatechange = () => {
      const state = this.peerConnection.iceConnectionState;
      const statusElem = document.getElementById('call-status-text');
      
      if (state === 'disconnected' || state === 'failed' || state === 'closed') {
        this.endCall(false);
      } else if (state === 'connected' && statusElem) {
        statusElem.textContent = 'Connected';
      }
    };
  },

  showCallUI() {
    let ui = document.getElementById('call-ui-container');
    if (!ui) {
      ui = DOM.create('div', 'call-ui');
      ui.id = 'call-ui-container';
      document.body.appendChild(ui);
    }

    const type = this.currentCall.type;
    const isVideo = type === 'video';

    ui.innerHTML = `
      <div class="call-header">
        <div class="call-status-text" id="call-status-text">${this.currentCall.status === 'calling' ? 'Calling...' : 'Connecting...'}</div>
        <div class="call-target-name">${DOM.escapeHTML(this.currentCall.targetName)}</div>
        <div class="call-timer" id="call-timer" style="display: none;">00:00</div>
      </div>
      
      <div class="call-video-container">
        <video id="remote-video-elem" class="remote-video" autoplay playsinline ${!isVideo ? 'style="display:none"' : ''}></video>
        
        <div id="call-avatar-overlay" style="position:absolute; inset:0; display:flex; align-items:center; justify-content:center; background:#111;">
          <div class="call-avatar-large">
            ${Avatar.render(this.currentCall.targetAvatar, this.currentCall.targetName, 'avatar-xl')}
          </div>
        </div>

        <div class="local-video" id="local-video-container" ${!isVideo ? 'style="display:none"' : ''}>
          <video id="local-video-elem" autoplay playsinline muted></video>
        </div>
      </div>

      <div class="call-controls">
        <button class="call-control-btn" id="btn-toggle-mic" onclick="window.CallUI.toggleMic()">
          🎤
        </button>
        <button class="call-control-btn" id="btn-toggle-video" onclick="window.CallUI.toggleVideo()">
          📹
        </button>
        <button class="call-control-btn end-call" onclick="window.CallUI.endCall(true)">
          <svg viewBox="0 0 24 24" width="28" height="28" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.42 19.42 0 0 1-3.33-2.67m-2.67-3.34a19.79 19.79 0 0 1-3.07-8.63A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91"></path><line x1="23" y1="1" x2="1" y2="23"></line></svg>
        </button>
      </div>
    `;

    setTimeout(() => ui.classList.add('active'), 50);
  },

  toggleMic() {
    if (this.localStream) {
      this.isMuted = !this.isMuted;
      this.localStream.getAudioTracks().forEach(track => track.enabled = !this.isMuted);
      this.updateControlButtons();
    }
  },

  toggleVideo() {
    if (this.localStream) {
      this.isVideoOff = !this.isVideoOff;
      this.localStream.getVideoTracks().forEach(track => track.enabled = !this.isVideoOff);
      
      const localContainer = document.getElementById('local-video-container');
      if (localContainer) {
        localContainer.style.display = this.isVideoOff ? 'none' : 'block';
      }
      
      this.updateControlButtons();
    }
  },

  updateControlButtons() {
    const micBtn = document.getElementById('btn-toggle-mic');
    if (micBtn) {
      micBtn.innerHTML = this.isMuted ? '🔇' : '🎤';
      if (this.isMuted) micBtn.classList.add('active');
      else micBtn.classList.remove('active');
    }

    const videoBtn = document.getElementById('btn-toggle-video');
    if (videoBtn) {
      videoBtn.innerHTML = this.isVideoOff ? '🚫' : '📹';
      if (this.isVideoOff) videoBtn.classList.add('active');
      else videoBtn.classList.remove('active');
    }
  },

  startTimer() {
    const timerElem = document.getElementById('call-timer');
    const statusElem = document.getElementById('call-status-text');
    
    if (timerElem && statusElem) {
      statusElem.style.display = 'none';
      timerElem.style.display = 'block';
      
      this.callDuration = 0;
      this.timerInterval = setInterval(() => {
        this.callDuration++;
        timerElem.textContent = Format.duration(this.callDuration);
      }, 1000);
    }
  },

  endCall(emit = true) {
    // Notify server
    if (emit && this.currentCall) {
      window.SocketClient.emit('call:end', { callId: this.currentCall.id });
      window.API.calls.update(this.currentCall.id, { 
        status: 'ended', 
        endedAt: new Date().toISOString() 
      }).catch(console.error);
    }

    // Cleanup WebRTC
    if (this.peerConnection) {
      this.peerConnection.close();
      this.peerConnection = null;
    }

    // Stop tracks
    if (this.localStream) {
      this.localStream.getTracks().forEach(track => track.stop());
      this.localStream = null;
    }

    // Clear UI
    clearInterval(this.timerInterval);
    const ui = document.getElementById('call-ui-container');
    if (ui) {
      ui.classList.remove('active');
      setTimeout(() => ui.remove(), 300);
    }

    window.SocketClient.stopCallSound();
    this.currentCall = null;
    this.iceCandidateQueue = [];
  }
};
