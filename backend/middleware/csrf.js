'use strict';

const crypto = require('crypto');
const { ApiError } = require('../utils/http');

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function getToken(req) {
  if (!req.session) return null;
  if (!req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(24).toString('hex');
  }
  return req.session.csrfToken;
}

/** Endpoint payload used by the frontend to seed its CSRF header. */
function csrfTokenHandler(req, res) {
  res.json({ success: true, data: { csrfToken: getToken(req) } });
}

/**
 * Double-verification CSRF defence:
 *  1. the request must send the session-bound token in `x-csrf-token`
 *  2. the Origin header (when present) must match this site
 * Combined with SameSite=Lax cookies this blocks cross-site form posts.
 */
function requireCsrf(req, res, next) {
  if (SAFE_METHODS.has(req.method)) return next();
  const expected = req.session && req.session.csrfToken;
  const provided = req.get('x-csrf-token');
  if (!expected || !provided || provided.length !== expected.length ||
      !crypto.timingSafeEqual(Buffer.from(provided), Buffer.from(expected))) {
    return next(new ApiError(403, 'Your session security token expired. Reload the page and try again.'));
  }
  const origin = req.get('origin');
  if (origin && origin !== `${req.protocol}://${req.get('host')}`) {
    return next(new ApiError(403, 'Cross-site request blocked.'));
  }
  next();
}

module.exports = { csrfTokenHandler, requireCsrf, getToken };
