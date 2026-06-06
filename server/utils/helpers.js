const { v4: uuidv4 } = require('uuid');

function generateId() {
  return uuidv4();
}

function getISOTimestamp() {
  return new Date().toISOString();
}

function getExpiryTimestamp(hours) {
  const date = new Date();
  date.setHours(date.getHours() + hours);
  return date.toISOString();
}

function formatFileUrl(subDir, filename) {
  return `/uploads/${subDir}/${filename}`;
}

module.exports = { generateId, getISOTimestamp, getExpiryTimestamp, formatFileUrl };
