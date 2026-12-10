'use strict';

const express = require('express');
const { query, one } = require('../config/db');
const { validate, parseId } = require('../utils/validate');
const { asyncHandler, ApiError, ok, created } = require('../utils/http');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

const STATUSES = ['interested', 'preparing', 'ready', 'applied', 'assessment', 'interview', 'accepted', 'rejected', 'withdrawn'];

router.get('/', asyncHandler(async (req, res) => {
  const rows = await query('SELECT * FROM applications WHERE user_id = ? ORDER BY COALESCE(deadline, created_at) ASC, id DESC', [req.user.id]);
  const today = new Date().toISOString().slice(0, 10);
  const items = rows.map((row) => ({
    ...row,
    overdue: Boolean(row.deadline && row.deadline < today && !['accepted', 'rejected', 'withdrawn'].includes(row.application_status)),
    daysLeft: row.deadline
      ? Math.ceil((new Date(`${row.deadline}T00:00:00Z`) - new Date(`${today}T00:00:00Z`)) / 86400000)
      : null
  }));
  const byStatus = {};
  for (const status of STATUSES) byStatus[status] = items.filter((i) => i.application_status === status).length;
  return ok(res, { items, byStatus });
}));

router.post('/', asyncHandler(async (req, res) => {
  const data = validate(req.body, {
    opportunity_type: { type: 'enum', enum: ['job', 'scholarship'], required: true, label: 'Opportunity type' },
    opportunity_id: { type: 'int', required: true, min: 1, label: 'Opportunity' },
    application_status: { type: 'enum', enum: STATUSES, default: 'interested', label: 'Status' },
    application_date: { type: 'date', label: 'Application date' },
    notes: { type: 'text', max: 3000, label: 'Notes' },
    documents: { type: 'string', max: 500, label: 'Documents' }
  });

  const table = data.opportunity_type === 'job' ? 'jobs' : 'scholarships';
  const opportunity = await one(`SELECT * FROM ${table} WHERE id = ?`, [data.opportunity_id]);
  if (!opportunity) throw new ApiError(404, 'That opportunity no longer exists.');

  const title = data.opportunity_type === 'job' ? opportunity.title : opportunity.scholarship_name;
  const organization = data.opportunity_type === 'job' ? opportunity.company_name : opportunity.provider;
  const deadline = opportunity.deadline || null;

  const existing = await one(
    'SELECT id FROM applications WHERE user_id = ? AND opportunity_type = ? AND opportunity_id = ?',
    [req.user.id, data.opportunity_type, data.opportunity_id]
  );
  if (existing) throw new ApiError(409, 'You are already tracking this opportunity.');

  const result = await query(
    `INSERT INTO applications
      (user_id, opportunity_type, opportunity_id, title, organization, application_status, application_date, deadline, notes, documents)
     VALUES (?,?,?,?,?,?,?,?,?,?)`,
    [req.user.id, data.opportunity_type, data.opportunity_id, title, organization,
      data.application_status, data.application_date, deadline, data.notes, data.documents]
  );
  return created(res, await one('SELECT * FROM applications WHERE id = ?', [result.insertId]));
}));

router.put('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const existing = await one('SELECT * FROM applications WHERE id = ? AND user_id = ?', [id, req.user.id]);
  if (!existing) throw new ApiError(404, 'Application not found.');

  const data = validate(req.body, {
    application_status: { type: 'enum', enum: STATUSES, label: 'Status' },
    application_date: { type: 'date', label: 'Application date' },
    deadline: { type: 'date', label: 'Deadline' },
    notes: { type: 'text', max: 3000, label: 'Notes' },
    documents: { type: 'string', max: 500, label: 'Documents' }
  });

  const status = data.application_status || existing.application_status;
  const applicationDate = data.application_date !== null && data.application_date !== undefined
    ? data.application_date
    : (status === 'applied' && !existing.application_date ? new Date().toISOString().slice(0, 10) : existing.application_date);

  await query(
    `UPDATE applications SET application_status = ?, application_date = ?, deadline = ?, notes = ?, documents = ?
     WHERE id = ? AND user_id = ?`,
    [status, applicationDate, data.deadline !== undefined ? data.deadline : existing.deadline,
      data.notes !== undefined ? data.notes : existing.notes,
      data.documents !== undefined ? data.documents : existing.documents,
      id, req.user.id]
  );
  return ok(res, await one('SELECT * FROM applications WHERE id = ?', [id]));
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const result = await query('DELETE FROM applications WHERE id = ? AND user_id = ?', [id, req.user.id]);
  if (!result.affectedRows) throw new ApiError(404, 'Application not found.');
  return ok(res, { deleted: true });
}));

module.exports = router;
