'use strict';

const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const config = require('../config/env');

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const DOC_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];

/** Detect a file type from its first bytes (never trust the browser header). */
function detectType(buffer) {
  if (!buffer || buffer.length < 4) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) return 'image/png';
  if (buffer.slice(0, 4).toString() === 'RIFF' && buffer.slice(8, 12).toString() === 'WEBP') return 'image/webp';
  if (buffer.slice(0, 5).toString() === '%PDF-') return 'application/pdf';
  return null;
}

async function ensureDir(dir) {
  await fs.mkdir(dir, { recursive: true });
  return dir;
}

async function storeUserFile(userId, buffer, mime, originalName) {
  const extensions = {
    'image/jpeg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
    'application/pdf': '.pdf'
  };
  const ext = extensions[mime];
  if (!ext) throw new Error('Unsupported file type');
  const dir = await ensureDir(path.join(config.uploadsDir, String(userId)));
  const name = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`;
  await fs.writeFile(path.join(dir, name), buffer);
  return {
    relative: path.posix.join(String(userId), name),
    originalName: path.basename(String(originalName || 'upload')).slice(0, 160)
  };
}

async function readUserFile(relative) {
  const full = path.resolve(config.uploadsDir, relative);
  const root = path.resolve(config.uploadsDir);
  if (!full.startsWith(root + path.sep)) throw new Error('Invalid file path');
  const buffer = await fs.readFile(full);
  return { buffer, mime: detectType(buffer) };
}

async function removeUserFile(relative) {
  if (!relative) return;
  const full = path.resolve(config.uploadsDir, relative);
  const root = path.resolve(config.uploadsDir);
  if (!full.startsWith(root + path.sep)) return;
  try { await fs.unlink(full); } catch (_) { /* already gone */ }
}

module.exports = { detectType, ensureDir, storeUserFile, readUserFile, removeUserFile, IMAGE_TYPES, DOC_TYPES };
