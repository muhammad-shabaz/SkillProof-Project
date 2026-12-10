'use strict';

const express = require('express');
const { query, one } = require('../config/db');
const { validate, parseId } = require('../utils/validate');
const { asyncHandler, ApiError, ok, created } = require('../utils/http');
const { requireAuth } = require('../middleware/auth');
const { uploadToMemory } = require('../middleware/security');
const { detectType, storeUserFile, removeUserFile } = require('../utils/files');

const router = express.Router();
router.use(requireAuth);

const evidenceSchema = {
  evidence_type: { type: 'enum', enum: ['project', 'certificate', 'experience', 'achievement', 'external_link', 'document', 'work_sample'], required: true, label: 'Evidence type' },
  title: { type: 'string', required: true, max: 180, label: 'Title' },
  description: { type: 'text', max: 2000, label: 'Description' },
  external_url: { type: 'url', label: 'External URL' }
};

async function skillIdsFor(userId, rawList) {
  if (!Array.isArray(rawList) || !rawList.length) return [];
  const ids = rawList.map(Number).filter((n) => Number.isInteger(n) && n > 0);
  if (!ids.length) return [];
  const rows = await query(
    `SELECT id FROM skills WHERE user_id = ? AND id IN (${ids.map(() => '?').join(',')})`,
    [userId, ...ids]
  );
  return rows.map((r) => r.id);
}

router.get('/', asyncHandler(async (req, res) => {
  const evidence = await query('SELECT * FROM evidence WHERE user_id = ? ORDER BY created_at DESC, id DESC', [req.user.id]);
  const mappings = await query(
    `SELECT se.skill_id, se.evidence_id, se.relevance_type, s.skill_name
       FROM skill_evidence se
       JOIN skills s ON s.id = se.skill_id
      WHERE s.user_id = ?`,
    [req.user.id]
  );
  const items = evidence.map((row) => ({
    ...row,
    skills: mappings.filter((m) => m.evidence_id === row.id).map((m) => ({
      id: m.skill_id, name: m.skill_name, relevance: m.relevance_type
    }))
  }));
  return ok(res, { items });
}));

router.post('/', asyncHandler(async (req, res) => {
  const data = validate(req.body, evidenceSchema);
  if (data.evidence_type === 'external_link' && !data.external_url) {
    throw new ApiError(400, 'External evidence needs a valid URL.', { external_url: 'A URL is required.' });
  }
  const result = await query(
    `INSERT INTO evidence (user_id, evidence_type, title, description, external_url, verification_status)
     VALUES (?,?,?,?,?, 'unverified')`,
    [req.user.id, data.evidence_type, data.title, data.description, data.external_url]
  );
  const id = result.insertId;
  const skillIds = await skillIdsFor(req.user.id, req.body.skill_ids);
  for (const skillId of skillIds) {
    await query('INSERT IGNORE INTO skill_evidence (skill_id, evidence_id, relevance_type) VALUES (?, ?, ?)', [skillId, id, 'supporting']);
  }
  const row = await one('SELECT * FROM evidence WHERE id = ?', [id]);
  return created(res, row);
}));

router.post('/:id/map-skill', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const data = validate(req.body, {
    skill_id: { type: 'int', required: true, min: 1, label: 'Skill' },
    relevance_type: { type: 'enum', enum: ['primary', 'supporting'], default: 'supporting', label: 'Relevance' }
  });
  const owned = await one('SELECT id FROM evidence WHERE id = ? AND user_id = ?', [id, req.user.id]);
  if (!owned) throw new ApiError(404, 'Evidence not found.');
  const skill = await one('SELECT id FROM skills WHERE id = ? AND user_id = ?', [data.skill_id, req.user.id]);
  if (!skill) throw new ApiError(404, 'Skill not found.');
  await query(
    `INSERT INTO skill_evidence (skill_id, evidence_id, relevance_type) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE relevance_type = VALUES(relevance_type)`,
    [data.skill_id, id, data.relevance_type]
  );
  return ok(res, { mapped: true });
}));

router.delete('/:id/map-skill/:skillId', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const skillId = parseId(req.params.skillId);
  const owned = await one('SELECT id FROM evidence WHERE id = ? AND user_id = ?', [id, req.user.id]);
  if (!owned) throw new ApiError(404, 'Evidence not found.');
  await query('DELETE FROM skill_evidence WHERE evidence_id = ? AND skill_id = ?', [id, skillId]);
  return ok(res, { removed: true });
}));

router.post('/:id/file', uploadToMemory.single('file'), asyncHandler(async (req, res) => {
  if (!req.file) throw new ApiError(400, 'Choose a file to upload.');
  const mime = detectType(req.file.buffer);
  if (!mime) throw new ApiError(400, 'Unsupported file content. Upload a PDF, JPEG or PNG.');
  const id = parseId(req.params.id);
  const row = await one('SELECT * FROM evidence WHERE id = ? AND user_id = ?', [id, req.user.id]);
  if (!row) throw new ApiError(404, 'Evidence not found.');
  const stored = await storeUserFile(req.user.id, req.file.buffer, mime, req.file.originalname);
  await query('UPDATE evidence SET file_path = ? WHERE id = ? AND user_id = ?', [stored.relative, id, req.user.id]);
  if (row.file_path) await removeUserFile(row.file_path);
  return ok(res, { path: stored.relative, url: `/api/uploads/${stored.relative}` });
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const row = await one('SELECT * FROM evidence WHERE id = ? AND user_id = ?', [id, req.user.id]);
  if (!row) throw new ApiError(404, 'Evidence not found.');
  await query('DELETE FROM evidence WHERE id = ? AND user_id = ?', [id, req.user.id]);
  if (row.file_path) await removeUserFile(row.file_path);
  return ok(res, { deleted: true });
}));

/**
 * Build evidence records from the user's existing library. Idempotent thanks
 * to the source_ref marker, so pressing the button twice does not duplicate.
 */
router.post('/sync-library', asyncHandler(async (req, res) => {
  const uid = req.user.id;
  const created = [];

  const projects = await query('SELECT * FROM projects WHERE user_id = ?', [uid]);
  for (const p of projects) {
    const ref = `project:${p.id}`;
    const existing = await one('SELECT id FROM evidence WHERE user_id = ? AND source_ref = ?', [uid, ref]);
    if (existing) continue;
    const r = await query(
      `INSERT INTO evidence (user_id, evidence_type, title, description, external_url, source_ref, verification_status)
       VALUES (?, 'project', ?, ?, ?, ?, 'self_reported')`,
      [uid, p.project_name, p.description, p.github_url || p.live_demo_url || p.project_url, ref]
    );
    created.push(r.insertId);
  }

  const certificates = await query('SELECT * FROM certificates WHERE user_id = ?', [uid]);
  for (const c of certificates) {
    const ref = `certificate:${c.id}`;
    const existing = await one('SELECT id FROM evidence WHERE user_id = ? AND source_ref = ?', [uid, ref]);
    if (existing) continue;
    const r = await query(
      `INSERT INTO evidence (user_id, evidence_type, title, description, external_url, source_ref, verification_status)
       VALUES (?, 'certificate', ?, ?, ?, ?, 'self_reported')`,
      [uid, c.certificate_name, `Issued by ${c.issuing_organization}`, c.credential_url, ref]
    );
    created.push(r.insertId);
  }

  const experience = await query('SELECT * FROM work_experience WHERE user_id = ?', [uid]);
  for (const e of experience) {
    const ref = `experience:${e.id}`;
    const existing = await one('SELECT id FROM evidence WHERE user_id = ? AND source_ref = ?', [uid, ref]);
    if (existing) continue;
    const r = await query(
      `INSERT INTO evidence (user_id, evidence_type, title, description, source_ref, verification_status)
       VALUES (?, 'experience', ?, ?, ?, 'self_reported')`,
      [uid, `${e.job_title} at ${e.organization}`, e.responsibilities, ref]
    );
    created.push(r.insertId);
  }

  const achievements = await query('SELECT * FROM achievements WHERE user_id = ?', [uid]);
  for (const a of achievements) {
    const ref = `achievement:${a.id}`;
    const existing = await one('SELECT id FROM evidence WHERE user_id = ? AND source_ref = ?', [uid, ref]);
    if (existing) continue;
    const r = await query(
      `INSERT INTO evidence (user_id, evidence_type, title, description, external_url, source_ref, verification_status)
       VALUES (?, 'achievement', ?, ?, ?, ?, 'self_reported')`,
      [uid, a.achievement_title, a.description, a.evidence_url, ref]
    );
    created.push(r.insertId);
  }

  return ok(res, { created: created.length });
}));

module.exports = router;
