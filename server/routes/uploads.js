const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');
const { upload, avatarUpload, getSubDir } = require('../middleware/upload');
const { uploadLimiter } = require('../middleware/rateLimiter');

router.post('/', authenticateToken, uploadLimiter, upload.single('file'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const subDir = getSubDir(req.file.mimetype);
    const fileUrl = `/uploads/${subDir}/${req.file.filename}`;

    res.json({
      url: fileUrl,
      name: req.file.originalname,
      size: req.file.size,
      mimetype: req.file.mimetype,
      type: subDir === 'images' ? 'image' : subDir === 'videos' ? 'video' : subDir === 'audio' ? 'audio' : 'document'
    });
  } catch (err) {
    console.error('[Upload] Error:', err);
    res.status(500).json({ error: 'Upload failed' });
  }
});

router.post('/avatar', authenticateToken, uploadLimiter, avatarUpload.single('avatar'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const fileUrl = `/uploads/avatars/${req.file.filename}`;
    res.json({ url: fileUrl });
  } catch (err) {
    console.error('[Upload] Avatar error:', err);
    res.status(500).json({ error: 'Avatar upload failed' });
  }
});

router.use((err, req, res, next) => {
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ error: 'File too large' });
  }
  if (err.message && err.message.includes('not allowed')) {
    return res.status(415).json({ error: err.message });
  }
  next(err);
});

module.exports = router;
