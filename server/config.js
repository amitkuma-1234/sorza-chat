require('dotenv').config();
const path = require('path');

module.exports = {
  port: parseInt(process.env.PORT, 10) || 3000,
  jwtSecret: process.env.JWT_SECRET || 'sorza_default_secret_change_me',
  jwtExpiresIn: '7d',
  dbPath: process.env.DB_PATH || path.join(__dirname, '..', 'data', 'sorza.db'),
  uploadMaxSize: parseInt(process.env.UPLOAD_MAX_SIZE, 10) || 52428800,
  uploadDir: path.join(__dirname, '..', 'uploads'),
  allowedFileTypes: {
    image: ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml'],
    video: ['video/mp4', 'video/webm', 'video/ogg'],
    audio: ['audio/mpeg', 'audio/ogg', 'audio/wav', 'audio/webm', 'audio/mp4'],
    document: [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'text/plain',
      'application/zip',
      'application/x-rar-compressed'
    ]
  },
  rateLimits: {
    general: { windowMs: 15 * 60 * 1000, max: 200 },
    auth: { windowMs: 15 * 60 * 1000, max: 100 },
    upload: { windowMs: 15 * 60 * 1000, max: 30 }
  },
  statusExpiryHours: 24,
  passwordResetExpiryMinutes: 30
};
