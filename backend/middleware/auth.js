'use strict';

const { one } = require('../config/db');
const { ApiError } = require('../utils/http');

/**
 * Load the signed-in user from the database on every request so that
 * deactivated accounts and role changes take effect immediately.
 */
async function attachUser(req, res, next) {
  req.user = null;
  const userId = req.session && req.session.userId;
  if (!userId) return next();
  try {
    const user = await one(
      'SELECT id, full_name, email, role, user_type, is_active, date_of_birth, created_at, last_login FROM users WHERE id = ?',
      [userId]
    );
    if (!user || !user.is_active) {
      req.session.destroy(() => {});
      return next();
    }
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

function requireAuth(req, res, next) {
  if (!req.user) return next(new ApiError(401, 'Please sign in to continue.'));
  next();
}

function requireAdmin(req, res, next) {
  if (!req.user) return next(new ApiError(401, 'Please sign in to continue.'));
  if (req.user.role !== 'admin') return next(new ApiError(403, 'Administrator access is required.'));
  next();
}

module.exports = { attachUser, requireAuth, requireAdmin };
