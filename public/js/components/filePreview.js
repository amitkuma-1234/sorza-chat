window.FilePreview = {
  render(file, onRemove) {
    const container = DOM.create('div', 'file-preview-bar');
    
    // Icon / Thumb
    const thumb = DOM.create('div', 'file-preview-thumb');
    
    if (file.type.startsWith('image/')) {
      const img = DOM.create('img');
      img.src = URL.createObjectURL(file);
      thumb.appendChild(img);
    } else if (file.type.startsWith('video/')) {
      const video = DOM.create('video');
      video.src = URL.createObjectURL(file);
      thumb.appendChild(video);
    } else if (file.type.startsWith('audio/')) {
      thumb.innerHTML = '🎵';
    } else {
      thumb.innerHTML = '📄';
    }

    // Info
    const info = DOM.create('div', 'file-preview-info');
    info.innerHTML = `
      <div class="file-preview-name">${DOM.escapeHTML(file.name)}</div>
      <div class="file-preview-size">${Format.fileSize(file.size)}</div>
    `;

    // Remove btn
    const removeBtn = DOM.create('button', 'btn-icon');
    removeBtn.innerHTML = '&times;';
    removeBtn.onclick = onRemove;

    container.appendChild(thumb);
    container.appendChild(info);
    container.appendChild(removeBtn);

    return container;
  },
  
  createFileInput(accept, onChange) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.style.display = 'none';
    
    input.onchange = (e) => {
      const file = e.target.files[0];
      if (file) onChange(file);
      // Reset so same file can be selected again
      input.value = '';
    };
    
    return input;
  }
};
