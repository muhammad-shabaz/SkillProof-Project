'use strict';

const express = require('express');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { query, one } = require('../config/db');
const { validate } = require('../utils/validate');
const { asyncHandler, ApiError, ok, created } = require('../utils/http');
const { authLimiter } = require('../middleware/security');
const config = require('../config/env');

const router = express.Router();

const registrationSchema = {
  full_name: { type: 'string', required: true, min: 2, max: 120, label: 'Full name' },
  email: { type: 'email', required: true, label: 'Email address' },
  password: { type: 'password', required: true, label: 'Password' },
  user_type: { type: 'enum', enum: ['student', 'job_seeker'], default: 'student', label: 'Account type' },
  country: { type: 'string', max: 80, label: 'Country' },
  education_level: { type: 'enum', enum: ['high_school', 'diploma', 'undergraduate', 'masters', 'phd', 'other'], label: 'Education level' },
  career_interest: { type: 'string', max: 120, label: 'Career interest' }
};

function publicUser(user) {
  return {
    id: user.id,
    fullName: user.full_name,
    email: user.email,
    role: user.role,
    userType: user.user_type,
    dateOfBirth: user.date_of_birth,
    createdAt: user.created_at,
    lastLogin: user.last_login
  };
}

async function establishSession(req, userId) {
  await new Promise((resolve, reject) => {
    req.session.regenerate((err) => (err ? reject(err) : resolve()));
  });
  req.session.userId = userId;
  // A fresh session gets a fresh CSRF token, issued on the next /api/csrf call.
  await new Promise((resolve, reject) => {
    req.session.save((err) => (err ? reject(err) : resolve()));
  });
}

router.post('/register', authLimiter, asyncHandler(async (req, res) => {
  const data = validate(req.body, registrationSchema);
  if (req.body.confirm_password !== undefined && req.body.confirm_password !== data.password) {
    throw new ApiError(400, 'Passwords do not match.', { confirm_password: 'Passwords do not match.' });
  }

  const existing = await one('SELECT id FROM users WHERE email = ?', [data.email]);
  if (existing) {
    throw new ApiError(409, 'An account with that email already exists.', { email: 'This email is already registered.' });
  }

  const passwordHash = await bcrypt.hash(data.password, 12);

  const result = await query(
    `INSERT INTO users (full_name, email, password_hash, role, user_type)
     VALUES (?, ?, ?, 'user', ?)`,
    [data.full_name, data.email, passwordHash, data.user_type]
  );
  const userId = result.insertId;

  await query(
    `INSERT INTO user_profiles (user_id, country, preferred_job_role, onboarding_step, onboarding_completed)
     VALUES (?, ?, ?, 1, 0)`,
    [userId, data.country || null, data.career_interest || null]
  );

  if (data.education_level && data.education_level !== 'other') {
    const level = ['high_school', 'diploma', 'undergraduate', 'masters', 'phd'].includes(data.education_level)
      ? data.education_level : 'undergraduate';
    await query(
      `INSERT INTO education (user_id, institution, degree, degree_level, education_status)
       VALUES (?, 'To be completed', ?, ?, 'ongoing')`,
      [userId, level.replace('_', ' '), level]
    );
  }

  await query(
    `INSERT INTO notifications (user_id, notification_type, title, message, link)
     VALUES (?, 'welcome', 'Welcome to SkillProof', 'Complete your profile to unlock analysis and recommendations.', '#/profile')`,
    [userId]
  );

  await establishSession(req, userId);
  const user = await one('SELECT * FROM users WHERE id = ?', [userId]);
  return created(res, { user: publicUser(user) });
}));

router.post('/login', authLimiter, asyncHandler(async (req, res) => {
  const data = validate(req.body, {
    email: { type: 'email', required: true, label: 'Email address' },
    password: { type: 'string', required: true, max: 128, label: 'Password' }
  });

  const user = await one('SELECT * FROM users WHERE email = ?', [data.email]);
  const invalid = new ApiError(401, 'Email or password is incorrect.');
  if (!user) {
    // Constant-ish work factor for unknown accounts.
    await bcrypt.compare(data.password, '$2a$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinva');
    throw invalid;
  }
  if (!user.is_active) throw new ApiError(403, 'This account has been deactivated. Contact an administrator.');

  const valid = await bcrypt.compare(data.password, user.password_hash);
  if (!valid) throw invalid;

  if (req.body.remember_me) {
    req.session.cookie.maxAge = 30 * 24 * 60 * 60 * 1000;
  }

  await query('UPDATE users SET last_login = NOW() WHERE id = ?', [user.id]);
  await establishSession(req, user.id);
  const fresh = await one('SELECT * FROM users WHERE id = ?', [user.id]);
  return ok(res, { user: publicUser(fresh) });
}));

router.post('/logout', asyncHandler(async (req, res) => {
  await new Promise((resolve) => req.session.destroy(() => resolve()));
  res.clearCookie('skillproof.sid');
  return ok(res, { loggedOut: true });
}));

router.get('/me', asyncHandler(async (req, res) => {
  if (!req.user) return ok(res, { user: null });
  const profile = await one('SELECT * FROM user_profiles WHERE user_id = ?', [req.user.id]);
  return ok(res, {
    user: publicUser(req.user),
    profile: profile ? {
      completed: Boolean(profile.onboarding_completed),
      step: profile.onboarding_step,
      headline: profile.professional_headline,
      photo: profile.profile_photo
    } : null
  });
}));

router.post('/forgot-password', authLimiter, asyncHandler(async (req, res) => {
  const data = validate(req.body, { email: { type: 'email', required: true, label: 'Email address' } });
  const user = await one('SELECT id FROM users WHERE email = ? AND is_active = 1', [data.email]);

  // Always return the same response so account existence is not disclosed.
  const response = {
    message: 'If an account exists for that email, reset instructions have been generated.'
  };

  if (user) {
    const token = crypto.randomBytes(32).toString('hex');
    const hash = crypto.createHash('sha256').update(token).digest('hex');
    await query(
      'UPDATE users SET reset_token_hash = ?, reset_token_expires = DATE_ADD(NOW(), INTERVAL 30 MINUTE) WHERE id = ?',
      [hash, user.id]
    );
    const resetUrl = `${config.siteUrl}/auth.html?mode=reset&token=${token}`;
    // No email provider is configured. In development the link is returned so
    // the flow is testable; in production it is never exposed to the client.
    if (!config.isProduction) response.developmentResetUrl = resetUrl;
  }

  return ok(res, response);
}));

router.post('/reset-password', authLimiter, asyncHandler(async (req, res) => {
  const data = validate(req.body, {
    token: { type: 'string', required: true, min: 32, max: 128, label: 'Reset token' },
    password: { type: 'password', required: true, label: 'New password' }
  });

  const hash = crypto.createHash('sha256').update(data.token).digest('hex');
  const user = await one(
    'SELECT id FROM users WHERE reset_token_hash = ? AND reset_token_expires > NOW() AND is_active = 1',
    [hash]
  );
  if (!user) throw new ApiError(400, 'That reset link is invalid or has expired.');

  const passwordHash = await bcrypt.hash(data.password, 12);
  await query(
    'UPDATE users SET password_hash = ?, reset_token_hash = NULL, reset_token_expires = NULL WHERE id = ?',
    [passwordHash, user.id]
  );
  await query('DELETE FROM sessions WHERE session_id <> ?', [req.sessionID]);
  return ok(res, { message: 'Your password has been updated. Sign in with the new password.' });
}));

router.put('/password', asyncHandler(async (req, res) => {
  if (!req.user) throw new ApiError(401, 'Please sign in to continue.');
  const data = validate(req.body, {
    current_password: { type: 'string', required: true, label: 'Current password' },
    new_password: { type: 'password', required: true, label: 'New password' }
  });
  const user = await one('SELECT password_hash FROM users WHERE id = ?', [req.user.id]);
  const valid = await bcrypt.compare(data.current_password, user.password_hash);
  if (!valid) throw new ApiError(400, 'Your current password is incorrect.', { current_password: 'Incorrect password.' });
  const hash = await bcrypt.hash(data.new_password, 12);
  await query('UPDATE users SET password_hash = ? WHERE id = ?', [hash, req.user.id]);
  return ok(res, { message: 'Password updated.' });
}));

module.exports = router;
