'use strict';

const express = require('express');
const { query, one } = require('../config/db');
const { validate, parseId } = require('../utils/validate');
const { asyncHandler, ApiError, ok, created } = require('../utils/http');
const { requireAuth } = require('../middleware/auth');
const { gatherProfile } = require('../services/profileData');
const { evaluateJob } = require('../algorithms/jobMatch');
const { evaluateScholarship } = require('../algorithms/scholarship');
const { goalSkillNames } = require('../services/matching');

const router = express.Router();
router.use(requireAuth);

router.get('/', asyncHandler(async (req, res) => {
  const rows = await query('SELECT * FROM saved_opportunities WHERE user_id = ? ORDER BY saved_at DESC', [req.user.id]);
  const snapshot = await gatherProfile(req.user.id);
  const skills = await goalSkillNames(snapshot);

  const jobIds = rows.filter((r) => r.opportunity_type === 'job').map((r) => r.opportunity_id);
  const scholarshipIds = rows.filter((r) => r.opportunity_type === 'scholarship').map((r) => r.opportunity_id);

  const jobs = jobIds.length
    ? await query(`SELECT * FROM jobs WHERE id IN (${jobIds.map(() => '?').join(',')})`, jobIds) : [];
  const requirements = jobIds.length
    ? await query(`SELECT * FROM job_required_skills WHERE job_id IN (${jobIds.map(() => '?').join(',')})`, jobIds) : [];
  const scholarships = scholarshipIds.length
    ? await query(`SELECT * FROM scholarships WHERE id IN (${scholarshipIds.map(() => '?').join(',')})`, scholarshipIds) : [];

  const items = [];
  for (const saved of rows) {
    if (saved.opportunity_type === 'job') {
      const job = jobs.find((j) => j.id === saved.opportunity_id);
      if (!job) continue;
      const match = evaluateJob(snapshot, job, requirements.filter((r) => r.job_id === job.id), { goalSkillNames: skills });
      items.push({
        id: saved.id,
        savedAt: saved.saved_at,
        type: 'job',
        opportunity: {
          id: job.id, title: job.title, organization: job.company_name, location: job.location,
          deadline: job.deadline, status: job.status, isDemo: Boolean(job.is_demo),
          verificationStatus: job.verification_status, applicationUrl: job.application_url,
          matchScore: match.matchScore, eligibility: match.eligibility,
          funding: null, workType: job.work_type
        }
      });
    } else {
      const scholarship = scholarships.find((s) => s.id === saved.opportunity_id);
      if (!scholarship) continue;
      const match = evaluateScholarship(snapshot, scholarship);
      items.push({
        id: saved.id,
        savedAt: saved.saved_at,
        type: 'scholarship',
        opportunity: {
          id: scholarship.id, title: scholarship.scholarship_name, organization: scholarship.provider,
          location: scholarship.country, deadline: scholarship.deadline, status: scholarship.status,
          isDemo: Boolean(scholarship.is_demo), verificationStatus: scholarship.verification_status,
          applicationUrl: scholarship.official_url, matchScore: match.matchScore,
          eligibility: match.status, funding: scholarship.funding_coverage,
          workType: scholarship.degree_level
        }
      });
    }
  }

  const typeFilter = req.query.type;
  return ok(res, {
    items: typeFilter === 'job' || typeFilter === 'scholarship' ? items.filter((i) => i.type === typeFilter) : items
  });
}));

router.post('/', asyncHandler(async (req, res) => {
  const data = validate(req.body, {
    opportunity_type: { type: 'enum', enum: ['job', 'scholarship'], required: true, label: 'Opportunity type' },
    opportunity_id: { type: 'int', required: true, min: 1, label: 'Opportunity' }
  });
  const table = data.opportunity_type === 'job' ? 'jobs' : 'scholarships';
  const opportunity = await one(`SELECT id FROM ${table} WHERE id = ?`, [data.opportunity_id]);
  if (!opportunity) throw new ApiError(404, 'That opportunity no longer exists.');

  await query(
    `INSERT INTO saved_opportunities (user_id, opportunity_type, opportunity_id) VALUES (?,?,?)
     ON DUPLICATE KEY UPDATE saved_at = saved_at`,
    [req.user.id, data.opportunity_type, data.opportunity_id]
  );
  const row = await one(
    'SELECT * FROM saved_opportunities WHERE user_id = ? AND opportunity_type = ? AND opportunity_id = ?',
    [req.user.id, data.opportunity_type, data.opportunity_id]
  );
  return created(res, row);
}));

router.delete('/by-opportunity/:type/:id', asyncHandler(async (req, res) => {
  const type = req.params.type;
  if (!['job', 'scholarship'].includes(type)) throw new ApiError(400, 'Invalid opportunity type.');
  const id = parseId(req.params.id);
  await query(
    'DELETE FROM saved_opportunities WHERE user_id = ? AND opportunity_type = ? AND opportunity_id = ?',
    [req.user.id, type, id]
  );
  return ok(res, { removed: true });
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const result = await query('DELETE FROM saved_opportunities WHERE id = ? AND user_id = ?', [id, req.user.id]);
  if (!result.affectedRows) throw new ApiError(404, 'Saved opportunity not found.');
  return ok(res, { deleted: true });
}));

module.exports = router;
