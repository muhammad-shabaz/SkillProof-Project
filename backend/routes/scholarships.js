'use strict';

const express = require('express');
const { query, one } = require('../config/db');
const { asyncHandler, ApiError, ok } = require('../utils/http');
const { requireAuth } = require('../middleware/auth');
const { parseId } = require('../utils/validate');
const { pagination } = require('../utils/collection');
const { gatherProfile } = require('../services/profileData');
const { evaluateScholarship } = require('../algorithms/scholarship');
const { scholarshipCard, evaluateSingleScholarship } = require('../services/matching');

const router = express.Router();
router.use(requireAuth);

router.get('/', asyncHandler(async (req, res) => {
  const { page, perPage, offset } = pagination(req, { page: 1, perPage: 9, maxPerPage: 30 });
  const clauses = ["status IN ('open','upcoming')"];
  const params = [];

  if (req.query.q) {
    clauses.push('(scholarship_name LIKE ? OR provider LIKE ? OR description LIKE ?)');
    const term = `%${String(req.query.q).slice(0, 80)}%`;
    params.push(term, term, term);
  }
  if (req.query.degree_level && ['undergraduate', 'masters', 'phd', 'any'].includes(req.query.degree_level)) {
    clauses.push('degree_level = ?');
    params.push(req.query.degree_level);
  }
  if (req.query.funding_type && ['fully_funded', 'partially_funded', 'tuition', 'stipend'].includes(req.query.funding_type)) {
    clauses.push('funding_type = ?');
    params.push(req.query.funding_type);
  }
  if (req.query.country) {
    clauses.push('country LIKE ?');
    params.push(`%${String(req.query.country).slice(0, 60)}%`);
  }

  const where = clauses.join(' AND ');
  const rows = await query(
    `SELECT * FROM scholarships WHERE ${where} ORDER BY COALESCE(deadline, '9999-12-31') ASC, id DESC LIMIT ? OFFSET ?`,
    [...params, perPage, offset]
  );
  const countRow = await one(`SELECT COUNT(*) AS total FROM scholarships WHERE ${where}`, params);
  const snapshot = await gatherProfile(req.user.id);
  const savedRows = await query("SELECT opportunity_id FROM saved_opportunities WHERE user_id = ? AND opportunity_type = 'scholarship'", [req.user.id]);
  const saved = new Set(savedRows.map((r) => r.opportunity_id));

  return ok(res, {
    items: rows.map((s) => ({ ...scholarshipCard(s, evaluateScholarship(snapshot, s)), saved: saved.has(s.id) })),
    pagination: { page, perPage, total: countRow.total, pages: Math.max(1, Math.ceil(countRow.total / perPage)) }
  });
}));

router.get('/recommendations', asyncHandler(async (req, res) => {
  const { recommendScholarships } = require('../services/matching');
  const items = await recommendScholarships(req.user.id);
  const savedRows = await query("SELECT opportunity_id FROM saved_opportunities WHERE user_id = ? AND opportunity_type = 'scholarship'", [req.user.id]);
  const saved = new Set(savedRows.map((r) => r.opportunity_id));
  return ok(res, {
    items: items.map((item) => ({ ...item, saved: saved.has(item.id) })),
    counts: {
      eligible: items.filter((i) => i.match.eligible).length,
      needsInfo: items.filter((i) => i.match.status === 'more_info_required').length,
      ineligible: items.filter((i) => i.match.status === 'not_eligible' || i.match.status === 'deadline_passed').length
    }
  });
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const bundle = await evaluateSingleScholarship(req.user.id, id);
  if (!bundle) throw new ApiError(404, 'Scholarship not found.');
  const saved = await one(
    "SELECT id FROM saved_opportunities WHERE user_id = ? AND opportunity_type = 'scholarship' AND opportunity_id = ?",
    [req.user.id, id]
  );
  const application = await one(
    "SELECT * FROM applications WHERE user_id = ? AND opportunity_type = 'scholarship' AND opportunity_id = ?",
    [req.user.id, id]
  );
  return ok(res, { ...scholarshipCard(bundle.scholarship, bundle.match), saved: Boolean(saved), application: application || null });
}));

router.get('/:id/eligibility', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const bundle = await evaluateSingleScholarship(req.user.id, id);
  if (!bundle) throw new ApiError(404, 'Scholarship not found.');
  return ok(res, {
    scholarship: { id: bundle.scholarship.id, name: bundle.scholarship.scholarship_name, provider: bundle.scholarship.provider },
    ...bundle.match
  });
}));

module.exports = router;
