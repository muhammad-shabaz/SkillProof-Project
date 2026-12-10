'use strict';

const express = require('express');
const { query, one } = require('../config/db');
const { asyncHandler, ApiError, ok } = require('../utils/http');
const { buildPortfolioView } = require('../services/portfolioView');
const { readUserFile, detectType } = require('../utils/files');
const { requireAuth } = require('../middleware/auth');
const { SLUG_RE } = require('../utils/validate');

const publicRouter = express.Router();

publicRouter.get('/portfolio/:slug', asyncHandler(async (req, res) => {
  const slug = String(req.params.slug || '');
  if (!SLUG_RE.test(slug)) throw new ApiError(404, 'Portfolio not found.');
  const portfolio = await one('SELECT * FROM portfolios WHERE slug = ? AND is_published = 1 AND visibility = ?', [slug, 'public']);
  if (!portfolio) throw new ApiError(404, 'This portfolio is private or does not exist.');

  const view = await buildPortfolioView(portfolio.user_id, { publicView: true });
  await query('UPDATE portfolios SET view_count = view_count + 1 WHERE id = ?', [portfolio.id]);
  return ok(res, view);
}));

/**
 * Private upload serving. A file is accessible when the requester owns it, or
 * when it is the profile photo of a published public portfolio. PDFs and
 * documents are never public.
 */
const uploadRouter = express.Router();

uploadRouter.get('/:userId/:filename', requireAuth, asyncHandler(async (req, res) => {
  const userId = Number(req.params.userId);
  const filename = String(req.params.filename || '');
  if (!Number.isInteger(userId) || userId < 1) throw new ApiError(404, 'File not found.');
  if (!/^\d{10,}-[a-f0-9]{16}\.(jpg|png|webp|pdf)$/.test(filename)) throw new ApiError(404, 'File not found.');

  const relative = `${userId}/${filename}`;
  const isOwner = req.user.id === userId;
  if (!isOwner) {
    const photo = await one(
      `SELECT 1 AS ok FROM user_profiles up
        JOIN portfolios p ON p.user_id = up.user_id
       WHERE up.user_id = ? AND up.profile_photo = ? AND p.is_published = 1 AND p.visibility = 'public'`,
      [userId, relative]
    );
    if (!photo) throw new ApiError(403, 'You do not have access to this file.');
  }

  try {
    const { buffer, mime } = await readUserFile(relative);
    res.setHeader('Content-Type', mime || detectType(buffer) || 'application/octet-stream');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, max-age=300');
    return res.send(buffer);
  } catch (_) {
    throw new ApiError(404, 'File not found.');
  }
}));

module.exports = { publicRouter, uploadRouter };
