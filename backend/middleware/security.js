'use strict';

const multer = require('multer');
const rateLimit = require('express-rate-limit');
const config = require('../config/env');
const { ApiError } = require('../utils/http');
const { IMAGE_TYPES, DOC_TYPES } = require('../utils/files');

const uploadToMemory = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxUploadBytes, files: 1 },
  fileFilter: (req, file, cb) => {
    const allowed = file.fieldname === 'photo' ? IMAGE_TYPES : DOC_TYPES;
    if (!allowed.includes(file.mimetype)) {
      return cb(new ApiError(400, `Unsupported file type. Allowed: ${allowed.join(', ')}`));
    }
    cb(null, true);
  }
});

const limiterOptions = {
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => res.status(429).json({
    success: false,
    error: { message: 'Too many requests. Please wait a moment and try again.' }
  })
};

const apiLimiter = rateLimit({ ...limiterOptions, windowMs: 15 * 60 * 1000, limit: 600 });
const authLimiter = rateLimit({ ...limiterOptions, windowMs: 15 * 60 * 1000, limit: 30, skipSuccessfulRequests: true });
const writeLimiter = rateLimit({ ...limiterOptions, windowMs: 60 * 1000, limit: 120 });

module.exports = { uploadToMemory, apiLimiter, authLimiter, writeLimiter };
