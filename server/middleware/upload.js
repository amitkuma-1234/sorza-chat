const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const config = require('../config');

if (!fs.existsSync(config.uploadDir)) {
  fs.mkdirSync(config.uploadDir, { recursive: true });
}

const subDirs = ['images', 'videos', 'audio', 'documents', 'avatars'];
for (const dir of subDirs) {
  const dirPath = path.join(config.uploadDir, dir);
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function getSubDir(mimetype) {
  if (config.allowedFileTypes.image.includes(mimetype)) return 'images';
  if (config.allowedFileTypes.video.includes(mimetype)) return 'videos';
  if (config.allowedFileTypes.audio.includes(mimetype)) return 'audio';
  if (config.allowedFileTypes.document.includes(mimetype)) return 'documents';
  return 'documents';
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const subDir = req.uploadSubDir || getSubDir(file.mimetype);
    const dest = path.join(config.uploadDir, subDir);
    cb(null, dest);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    const filename = `${uuidv4()}${ext}`;
    cb(null, filename);
  }
});

function fileFilter(req, file, cb) {
  const allAllowed = [
    ...config.allowedFileTypes.image,
    ...config.allowedFileTypes.video,
    ...config.allowedFileTypes.audio,
    ...config.allowedFileTypes.document
  ];
  if (allAllowed.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error(`File type ${file.mimetype} is not allowed`), false);
  }
}

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: config.uploadMaxSize }
});

const avatarStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(config.uploadDir, 'avatars'));
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${uuidv4()}${ext}`);
  }
});

const avatarUpload = multer({
  storage: avatarStorage,
  fileFilter: (req, file, cb) => {
    if (config.allowedFileTypes.image.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed for avatars'), false);
    }
  },
  limits: { fileSize: 5 * 1024 * 1024 }
});

module.exports = { upload, avatarUpload, getSubDir };
