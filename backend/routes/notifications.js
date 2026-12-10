'use strict';

const express = require('express');
const { query, one } = require('../config/db');
const { parseId } = require('../utils/validate');
const { asyncHandler, ok } = require('../utils/http');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

router.get('/', asyncHandler(async (req, res) => {
  const items = await query('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 100', [req.user.id]);
  const unread = await one('SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND is_read = 0', [req.user.id]);
  return ok(res, { items, unread: unread.n });
}));

router.put('/read-all', asyncHandler(async (req, res) => {
  await query('UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0', [req.user.id]);
  return ok(res, { read: true });
}));

router.put('/:id/read', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  await query('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?', [id, req.user.id]);
  return ok(res, { read: true });
}));

module.exports = router;
