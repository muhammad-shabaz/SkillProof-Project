'use strict';

const express = require('express');
const { query, one } = require('../config/db');
const { asyncHandler, ApiError, ok } = require('../utils/http');
const { requireAuth } = require('../middleware/auth');
const { parseId } = require('../utils/validate');
const { pagination } = require('../utils/collection');
const { gatherProfile } = require('../services/profileData');
const { evaluateJob } = require('../algorithms/jobMatch');
const { goalSkillNames, requirementsForJobs, jobCard, evaluateSingleJob } = require('../services/matching');

const router = express.Router();
router.use(requireAuth);

router.get('/', asyncHandler(async (req, res) => {
  const { page, perPage, offset } = pagination(req, { page: 1, perPage: 9, maxPerPage: 30 });
  const clauses = ["status = 'open'"];
  const params = [];

  if (req.query.q) {
    clauses.push('(title LIKE ? OR company_name LIKE ? OR description LIKE ?)');
    const term = `%${String(req.query.q).slice(0, 80)}%`;
    params.push(term, term, term);
  }
  if (req.query.work_type && ['remote', 'onsite', 'hybrid', 'any'].includes(req.query.work_type)) {
    clauses.push('work_type = ?');
    params.push(req.query.work_type);
  }
  if (req.query.employment_type && ['full_time', 'part_time', 'internship', 'freelance', 'graduate'].includes(req.query.employment_type)) {
    clauses.push('employment_type = ?');
    params.push(req.query.employment_type);
  }
  if (req.query.experience_level && ['entry', 'junior', 'mid', 'senior'].includes(req.query.experience_level)) {
    clauses.push('experience_level = ?');
    params.push(req.query.experience_level);
  }
  if (req.query.location) {
    clauses.push('location LIKE ?');
    params.push(`%${String(req.query.location).slice(0, 60)}%`);
  }

  const where = clauses.join(' AND ');
  const jobs = await query(
    `SELECT * FROM jobs WHERE ${where} ORDER BY COALESCE(deadline, '9999-12-31') ASC, id DESC LIMIT ? OFFSET ?`,
    [...params, perPage, offset]
  );
  const countRow = await one(`SELECT COUNT(*) AS total FROM jobs WHERE ${where}`, params);
  const requirements = await requirementsForJobs(jobs.map((j) => j.id));
  const snapshot = await gatherProfile(req.user.id);
  const skills = await goalSkillNames(snapshot);

  const savedRows = await query("SELECT opportunity_id FROM saved_opportunities WHERE user_id = ? AND opportunity_type = 'job'", [req.user.id]);
  const saved = new Set(savedRows.map((r) => r.opportunity_id));

  const items = jobs.map((job) => {
    const match = evaluateJob(snapshot, job, requirements.get(job.id) || [], { goalSkillNames: skills });
    return { ...jobCard(job, match), saved: saved.has(job.id) };
  });

  return ok(res, {
    items,
    pagination: { page, perPage, total: countRow.total, pages: Math.max(1, Math.ceil(countRow.total / perPage)) }
  });
}));

router.get('/recommendations', asyncHandler(async (req, res) => {
  const { recommendJobs } = require('../services/matching');
  const items = await recommendJobs(req.user.id);
  const savedRows = await query("SELECT opportunity_id FROM saved_opportunities WHERE user_id = ? AND opportunity_type = 'job'", [req.user.id]);
  const saved = new Set(savedRows.map((r) => r.opportunity_id));
  return ok(res, {
    items: items.map((item) => ({ ...item, saved: saved.has(item.id) })),
    counts: {
      eligible: items.filter((i) => i.match.eligibility === 'eligible').length,
      partial: items.filter((i) => i.match.eligibility === 'partial').length,
      notEligible: items.filter((i) => i.match.eligibility === 'not_eligible').length
    }
  });
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const bundle = await evaluateSingleJob(req.user.id, id);
  if (!bundle) throw new ApiError(404, 'Job not found.');
  const saved = await one(
    "SELECT id FROM saved_opportunities WHERE user_id = ? AND opportunity_type = 'job' AND opportunity_id = ?",
    [req.user.id, id]
  );
  const application = await one(
    "SELECT * FROM applications WHERE user_id = ? AND opportunity_type = 'job' AND opportunity_id = ?",
    [req.user.id, id]
  );
  return ok(res, {
    ...jobCard(bundle.job, bundle.match),
    requirements: bundle.requirements,
    saved: Boolean(saved),
    application: application || null
  });
}));

router.get('/:id/match-analysis', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const bundle = await evaluateSingleJob(req.user.id, id);
  if (!bundle) throw new ApiError(404, 'Job not found.');
  return ok(res, {
    job: { id: bundle.job.id, title: bundle.job.title, company: bundle.job.company_name },
    ...bundle.match
  });
}));

module.exports = router;
