'use strict';

const path = require('path');
const crypto = require('crypto');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });

function num(value, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

const NODE_ENV = process.env.NODE_ENV || 'development';
const isProduction = NODE_ENV === 'production';

let sessionSecret = process.env.SESSION_SECRET;
if (!sessionSecret) {
  if (isProduction) {
    throw new Error('SESSION_SECRET must be set in production.');
  }
  sessionSecret = crypto.randomBytes(32).toString('hex');
  // eslint-disable-next-line no-console
  console.warn('[skillproof] SESSION_SECRET not set — using an ephemeral development secret.');
}

const config = {
  env: NODE_ENV,
  isProduction,
  port: num(process.env.PORT, 3000) || 3000,
  siteUrl: (process.env.SITE_URL || `http://localhost:${num(process.env.PORT, 3000) || 3000}`).replace(/\/$/, ''),
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: num(process.env.DB_PORT, 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'skillproof'
  },
  session: {
    secret: sessionSecret,
    maxAgeMs: num(process.env.SESSION_MAX_AGE_HOURS, 168) * 60 * 60 * 1000
  },
  uploadsDir: path.resolve(__dirname, '..', '..', process.env.UPLOAD_DIR || 'backend/uploads'),
  reportsDir: path.resolve(__dirname, '..', '..', process.env.REPORT_DIR || 'backend/reports'),
  maxUploadBytes: num(process.env.MAX_UPLOAD_MB, 5) * 1024 * 1024,
  demoData: String(process.env.DEMO_DATA || 'true').toLowerCase() === 'true'
};

module.exports = config;
