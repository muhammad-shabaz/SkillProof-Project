'use strict';

const express = require('express');
const { query, one } = require('../config/db');
const { validate, parseId } = require('../utils/validate');
const { asyncHandler, ApiError, ok, created } = require('../utils/http');
const { requireAuth } = require('../middleware/auth');

/**
 * Build an authenticated CRUD router for a user-owned library table
 * (education, skills, projects, certificates, experience, achievements, links).
 * Ownership is enforced in every query, so one user can never read or mutate
 * another user's rows.
 */
function libraryRouter({ table, schema, orderBy = 'id DESC', listExtras, afterCreate, afterUpdate }) {
  const router = express.Router();
  const columns = Object.keys(schema);

  router.use(requireAuth);

  router.get('/', asyncHandler(async (req, res) => {
    const rows = await query(`SELECT * FROM ${table} WHERE user_id = ? ORDER BY ${orderBy}`, [req.user.id]);
    const extras = listExtras ? await listExtras(rows, req.user.id) : {};
    return ok(res, { items: rows, ...extras });
  }));

  router.post('/', asyncHandler(async (req, res) => {
    const data = validate(req.body, schema);
    const cols = ['user_id', ...columns];
    const values = [req.user.id, ...columns.map((c) => data[c] ?? null)];
    const result = await query(
      `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`,
      values
    );
    if (afterCreate) await afterCreate(result.insertId, data, req.user.id);
    const row = await one(`SELECT * FROM ${table} WHERE id = ? AND user_id = ?`, [result.insertId, req.user.id]);
    return created(res, row);
  }));

  router.put('/:id', asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const existing = await one(`SELECT id FROM ${table} WHERE id = ? AND user_id = ?`, [id, req.user.id]);
    if (!existing) throw new ApiError(404, 'Record not found.');
    const data = validate(req.body, schema);
    const assignments = columns.map((c) => `${c} = ?`).join(', ');
    const values = [...columns.map((c) => data[c] ?? null), id, req.user.id];
    await query(`UPDATE ${table} SET ${assignments} WHERE id = ? AND user_id = ?`, values);
    if (afterUpdate) await afterUpdate(id, data, req.user.id);
    const row = await one(`SELECT * FROM ${table} WHERE id = ? AND user_id = ?`, [id, req.user.id]);
    return ok(res, row);
  }));

  router.delete('/:id', asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const result = await query(`DELETE FROM ${table} WHERE id = ? AND user_id = ?`, [id, req.user.id]);
    if (!result.affectedRows) throw new ApiError(404, 'Record not found.');
    return ok(res, { deleted: true });
  }));

  return router;
}

module.exports = { libraryRouter };
