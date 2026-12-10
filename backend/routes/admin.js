'use strict';

const express = require('express');
const { query, one, transaction } = require('../config/db');
const { validate, parseId } = require('../utils/validate');
const { asyncHandler, ApiError, ok, created } = require('../utils/http');
const { requireAdmin } = require('../middleware/auth');
const { pagination } = require('../utils/collection');

const router = express.Router();
router.use(requireAdmin);

async function audit(adminId, action, entityType, entityId, details) {
  await query(
    'INSERT INTO admin_audit_log (admin_user_id, action, entity_type, entity_id, details) VALUES (?,?,?,?,?)',
    [adminId, action, entityType, entityId || null, details ? JSON.stringify(details) : null]
  );
}

const jobSchema = {
  title: { type: 'string', required: true, max: 180, label: 'Job title' },
  company_name: { type: 'string', required: true, max: 180, label: 'Company' },
  description: { type: 'text', required: true, max: 8000, label: 'Description' },
  location: { type: 'string', max: 140, label: 'Location' },
  work_type: { type: 'enum', enum: ['remote', 'onsite', 'hybrid', 'any'], default: 'any', label: 'Work type' },
  experience_level: { type: 'enum', enum: ['entry', 'junior', 'mid', 'senior'], default: 'entry', label: 'Experience level' },
  employment_type: { type: 'enum', enum: ['full_time', 'part_time', 'internship', 'freelance', 'graduate'], default: 'full_time', label: 'Employment type' },
  min_experience_months: { type: 'int', min: 0, max: 600, default: 0, label: 'Minimum experience (months)' },
  min_education: { type: 'enum', enum: ['none', 'high_school', 'undergraduate', 'masters', 'phd'], default: 'none', label: 'Minimum education' },
  education_requirements: { type: 'text', max: 2000, label: 'Education requirements' },
  experience_requirements: { type: 'text', max: 2000, label: 'Experience requirements' },
  salary_min: { type: 'number', min: 0, label: 'Salary minimum' },
  salary_max: { type: 'number', min: 0, label: 'Salary maximum' },
  salary_currency: { type: 'string', max: 3, label: 'Salary currency' },
  application_url: { type: 'url', label: 'Application URL' },
  source_name: { type: 'string', max: 160, label: 'Source name' },
  source_url: { type: 'url', label: 'Source URL' },
  target_role_key: { type: 'string', max: 60, label: 'Target role' },
  date_posted: { type: 'date', label: 'Date posted' },
  deadline: { type: 'date', label: 'Deadline' },
  verification_status: { type: 'enum', enum: ['verified', 'needs_recheck', 'unverified', 'expired', 'demo'], default: 'unverified', label: 'Verification status' },
  status: { type: 'enum', enum: ['open', 'closed', 'expired'], default: 'open', label: 'Status' }
};

const scholarshipSchema = {
  scholarship_name: { type: 'string', required: true, max: 200, label: 'Scholarship name' },
  provider: { type: 'string', required: true, max: 180, label: 'Provider' },
  scholarship_type: { type: 'enum', enum: ['merit', 'need', 'research', 'general'], default: 'general', label: 'Type' },
  description: { type: 'text', required: true, max: 8000, label: 'Description' },
  country: { type: 'string', max: 100, label: 'Country' },
  institution: { type: 'string', max: 180, label: 'Institution' },
  eligible_nationalities: { type: 'string', max: 500, label: 'Eligible nationalities' },
  eligible_countries: { type: 'string', max: 500, label: 'Eligible countries' },
  degree_level: { type: 'enum', enum: ['undergraduate', 'masters', 'phd', 'any'], default: 'any', label: 'Degree level' },
  eligible_fields: { type: 'string', max: 500, label: 'Eligible fields' },
  min_gpa: { type: 'number', min: 0, max: 100, label: 'Minimum GPA' },
  gpa_scale: { type: 'number', min: 1, max: 100, label: 'GPA scale' },
  min_age: { type: 'int', min: 0, max: 100, label: 'Minimum age' },
  max_age: { type: 'int', min: 0, max: 100, label: 'Maximum age' },
  financial_need_required: { type: 'bool', default: false, label: 'Financial need required' },
  funding_type: { type: 'enum', enum: ['fully_funded', 'partially_funded', 'tuition', 'stipend'], default: 'partially_funded', label: 'Funding type' },
  funding_amount: { type: 'number', min: 0, label: 'Funding amount' },
  funding_currency: { type: 'string', max: 3, label: 'Funding currency' },
  funding_coverage: { type: 'string', max: 300, label: 'Funding coverage' },
  required_documents: { type: 'text', max: 1500, label: 'Required documents' },
  opening_date: { type: 'date', label: 'Opening date' },
  deadline: { type: 'date', label: 'Deadline' },
  official_url: { type: 'url', label: 'Official URL' },
  source_url: { type: 'url', label: 'Source URL' },
  verification_status: { type: 'enum', enum: ['verified', 'needs_recheck', 'unverified', 'expired', 'demo'], default: 'unverified', label: 'Verification status' },
  status: { type: 'enum', enum: ['open', 'closed', 'expired', 'upcoming'], default: 'open', label: 'Status' }
};

function assertVerifiedIntegrity(data) {
  if (data.verification_status === 'verified') {
    if (!data.source_url) throw new ApiError(400, 'A verified record requires a source URL.', { source_url: 'Required for verification.' });
    if (!data.deadline) throw new ApiError(400, 'A verified opportunity requires a deadline.', { deadline: 'Required for verification.' });
  }
}

async function replaceJobSkills(jobId, skills, conn) {
  await query('DELETE FROM job_required_skills WHERE job_id = ?', [jobId], conn);
  if (!Array.isArray(skills)) return;
  for (const skill of skills.slice(0, 30)) {
    const name = String(skill.skill_name || '').trim().slice(0, 100);
    if (!name) continue;
    const type = skill.requirement_type === 'preferred' ? 'preferred' : 'required';
    const level = ['beginner', 'intermediate', 'advanced', 'expert'].includes(skill.min_proficiency) ? skill.min_proficiency : 'intermediate';
    await query(
      `INSERT INTO job_required_skills (job_id, skill_name, requirement_type, is_mandatory, min_proficiency)
       VALUES (?,?,?,?,?)`,
      [jobId, name, type, skill.is_mandatory ? 1 : 0, level], conn
    );
  }
}

// --- Dashboard -------------------------------------------------------------
router.get('/dashboard', asyncHandler(async (req, res) => {
  const [users, students, jobSeekers, portfolios, jobs, scholarships, saved, applications, pendingJobs, pendingScholarships, recentAudit] = await Promise.all([
    one('SELECT COUNT(*) AS n FROM users'),
    one("SELECT COUNT(*) AS n FROM users WHERE user_type = 'student'"),
    one("SELECT COUNT(*) AS n FROM users WHERE user_type = 'job_seeker'"),
    one('SELECT COUNT(*) AS n FROM portfolios WHERE is_published = 1'),
    one('SELECT COUNT(*) AS n FROM jobs'),
    one('SELECT COUNT(*) AS n FROM scholarships'),
    one('SELECT COUNT(*) AS n FROM saved_opportunities'),
    one('SELECT COUNT(*) AS n FROM applications'),
    one("SELECT COUNT(*) AS n FROM jobs WHERE verification_status IN ('unverified','needs_recheck','demo')"),
    one("SELECT COUNT(*) AS n FROM scholarships WHERE verification_status IN ('unverified','needs_recheck','demo')"),
    query(`SELECT a.*, u.full_name AS admin_name FROM admin_audit_log a JOIN users u ON u.id = a.admin_user_id ORDER BY a.created_at DESC LIMIT 8`)
  ]);

  return ok(res, {
    counts: {
      users: users.n, students: students.n, jobSeekers: jobSeekers.n,
      publishedPortfolios: portfolios.n, jobs: jobs.n, scholarships: scholarships.n,
      savedOpportunities: saved.n, applications: applications.n,
      pendingVerification: pendingJobs.n + pendingScholarships.n
    },
    recentAudit
  });
}));

// --- Users -----------------------------------------------------------------
router.get('/users', asyncHandler(async (req, res) => {
  const { page, perPage, offset } = pagination(req, { page: 1, perPage: 20, maxPerPage: 100 });
  const clauses = ['1=1'];
  const params = [];
  if (req.query.q) {
    clauses.push('(full_name LIKE ? OR email LIKE ?)');
    const term = `%${String(req.query.q).slice(0, 80)}%`;
    params.push(term, term);
  }
  const where = clauses.join(' AND ');
  const users = await query(
    `SELECT u.id, u.full_name, u.email, u.role, u.user_type, u.is_active, u.created_at, u.last_login,
            (SELECT COUNT(*) FROM skills s WHERE s.user_id = u.id) AS skill_count,
            (SELECT COUNT(*) FROM portfolios p WHERE p.user_id = u.id AND p.is_published = 1) AS published_portfolio
       FROM users u WHERE ${where} ORDER BY u.created_at DESC LIMIT ? OFFSET ?`,
    [...params, perPage, offset]
  );
  const total = await one(`SELECT COUNT(*) AS n FROM users WHERE ${where}`, params);
  return ok(res, { items: users, pagination: { page, perPage, total: total.n, pages: Math.max(1, Math.ceil(total.n / perPage)) } });
}));

router.put('/users/:id/status', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const data = validate(req.body, { is_active: { type: 'bool', required: true, label: 'Active status' } });
  if (id === req.user.id && !data.is_active) throw new ApiError(400, 'You cannot deactivate your own administrator account.');
  const target = await one('SELECT id, email, role FROM users WHERE id = ?', [id]);
  if (!target) throw new ApiError(404, 'User not found.');
  if (target.role === 'admin' && !data.is_active) {
    const admins = await one("SELECT COUNT(*) AS n FROM users WHERE role = 'admin' AND is_active = 1");
    if (admins.n <= 1) throw new ApiError(400, 'At least one active administrator must remain.');
  }
  await query('UPDATE users SET is_active = ? WHERE id = ?', [data.is_active ? 1 : 0, id]);
  if (!data.is_active) await query('DELETE FROM sessions WHERE data LIKE ?', [`%${id}%`]);
  await audit(req.user.id, data.is_active ? 'user.activate' : 'user.deactivate', 'user', id, { email: target.email });
  return ok(res, { id, is_active: data.is_active });
}));

// --- Jobs ------------------------------------------------------------------
router.get('/jobs', asyncHandler(async (req, res) => {
  const items = await query('SELECT * FROM jobs ORDER BY created_at DESC, id DESC LIMIT 300');
  return ok(res, { items });
}));

router.post('/jobs', asyncHandler(async (req, res) => {
  const data = validate(req.body, jobSchema);
  assertVerifiedIntegrity(data);
  const result = await transaction(async (conn) => {
    const columns = Object.keys(jobSchema);
    const insert = await query(
      `INSERT INTO jobs (${columns.join(', ')}, created_by) VALUES (${columns.map(() => '?').join(', ')}, ?)`,
      [...columns.map((c) => (typeof data[c] === 'boolean' ? (data[c] ? 1 : 0) : data[c] ?? null)), req.user.id],
      conn
    );
    await replaceJobSkills(insert.insertId, req.body.skills, conn);
    return insert;
  });
  await audit(req.user.id, 'job.create', 'job', result.insertId, { title: data.title });
  const job = await one('SELECT * FROM jobs WHERE id = ?', [result.insertId]);
  const skills = await query('SELECT * FROM job_required_skills WHERE job_id = ?', [result.insertId]);
  return created(res, { ...job, skills });
}));

router.put('/jobs/:id', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const existing = await one('SELECT * FROM jobs WHERE id = ?', [id]);
  if (!existing) throw new ApiError(404, 'Job not found.');
  const data = validate(req.body, jobSchema);
  assertVerifiedIntegrity(data);

  await transaction(async (conn) => {
    const columns = Object.keys(jobSchema);
    await query(
      `UPDATE jobs SET ${columns.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`,
      [...columns.map((c) => (typeof data[c] === 'boolean' ? (data[c] ? 1 : 0) : data[c] ?? null)), id],
      conn
    );
    if (Array.isArray(req.body.skills)) await replaceJobSkills(id, req.body.skills, conn);
  });

  await audit(req.user.id, 'job.update', 'job', id, { title: data.title });
  const job = await one('SELECT * FROM jobs WHERE id = ?', [id]);
  const skills = await query('SELECT * FROM job_required_skills WHERE job_id = ?', [id]);
  return ok(res, { ...job, skills });
}));

router.delete('/jobs/:id', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const existing = await one('SELECT title FROM jobs WHERE id = ?', [id]);
  if (!existing) throw new ApiError(404, 'Job not found.');
  await query('DELETE FROM jobs WHERE id = ?', [id]);
  await audit(req.user.id, 'job.delete', 'job', id, { title: existing.title });
  return ok(res, { deleted: true });
}));

// --- Scholarships ----------------------------------------------------------
router.get('/scholarships', asyncHandler(async (req, res) => {
  const items = await query('SELECT * FROM scholarships ORDER BY created_at DESC, id DESC LIMIT 300');
  return ok(res, { items });
}));

router.post('/scholarships', asyncHandler(async (req, res) => {
  const data = validate(req.body, scholarshipSchema);
  assertVerifiedIntegrity(data);
  const columns = Object.keys(scholarshipSchema);
  const result = await query(
    `INSERT INTO scholarships (${columns.join(', ')}, created_by) VALUES (${columns.map(() => '?').join(', ')}, ?)`,
    [...columns.map((c) => (typeof data[c] === 'boolean' ? (data[c] ? 1 : 0) : data[c] ?? null)), req.user.id]
  );
  await audit(req.user.id, 'scholarship.create', 'scholarship', result.insertId, { name: data.scholarship_name });
  return created(res, await one('SELECT * FROM scholarships WHERE id = ?', [result.insertId]));
}));

router.put('/scholarships/:id', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const existing = await one('SELECT * FROM scholarships WHERE id = ?', [id]);
  if (!existing) throw new ApiError(404, 'Scholarship not found.');
  const data = validate(req.body, scholarshipSchema);
  assertVerifiedIntegrity(data);
  const columns = Object.keys(scholarshipSchema);
  await query(
    `UPDATE scholarships SET ${columns.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`,
    [...columns.map((c) => (typeof data[c] === 'boolean' ? (data[c] ? 1 : 0) : data[c] ?? null)), id]
  );
  await audit(req.user.id, 'scholarship.update', 'scholarship', id, { name: data.scholarship_name });
  return ok(res, await one('SELECT * FROM scholarships WHERE id = ?', [id]));
}));

router.delete('/scholarships/:id', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const existing = await one('SELECT scholarship_name FROM scholarships WHERE id = ?', [id]);
  if (!existing) throw new ApiError(404, 'Scholarship not found.');
  await query('DELETE FROM scholarships WHERE id = ?', [id]);
  await audit(req.user.id, 'scholarship.delete', 'scholarship', id, { name: existing.scholarship_name });
  return ok(res, { deleted: true });
}));

// --- Verification ----------------------------------------------------------
router.get('/opportunities/pending-verification', asyncHandler(async (req, res) => {
  const jobs = await query("SELECT id, title AS name, company_name AS provider, deadline, verification_status, last_verified_at FROM jobs WHERE verification_status IN ('unverified','needs_recheck','demo') ORDER BY created_at DESC LIMIT 100");
  const scholarships = await query("SELECT id, scholarship_name AS name, provider, deadline, verification_status, last_verified_at FROM scholarships WHERE verification_status IN ('unverified','needs_recheck','demo') ORDER BY created_at DESC LIMIT 100");
  return ok(res, {
    jobs: jobs.map((j) => ({ ...j, type: 'job' })),
    scholarships: scholarships.map((s) => ({ ...s, type: 'scholarship' }))
  });
}));

router.post('/opportunities/:id/verify', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const data = validate(req.body, {
    type: { type: 'enum', enum: ['job', 'scholarship'], required: true, label: 'Opportunity type' }
  });
  const table = data.type === 'job' ? 'jobs' : 'scholarships';
  const record = await one(`SELECT * FROM ${table} WHERE id = ?`, [id]);
  if (!record) throw new ApiError(404, 'Opportunity not found.');
  if (!record.source_url) throw new ApiError(400, 'Add a source URL before verifying this record.');
  if (!record.deadline) throw new ApiError(400, 'Add a deadline before verifying this record.');

  await query(
    `UPDATE ${table} SET verification_status = 'verified', last_verified_at = NOW(), is_demo = 0,
       status = CASE WHEN deadline IS NOT NULL AND deadline < CURDATE() THEN 'expired' ELSE 'open' END
     WHERE id = ?`,
    [id]
  );
  await audit(req.user.id, 'opportunity.verify', data.type, id, { name: data.type === 'job' ? record.title : record.scholarship_name });
  return ok(res, await one(`SELECT * FROM ${table} WHERE id = ?`, [id]));
}));

router.get('/audit-log', asyncHandler(async (req, res) => {
  const items = await query(
    `SELECT a.*, u.full_name AS admin_name FROM admin_audit_log a JOIN users u ON u.id = a.admin_user_id
     ORDER BY a.created_at DESC LIMIT 100`
  );
  return ok(res, { items });
}));

module.exports = router;
