'use strict';

const express = require('express');
const { query, one, transaction } = require('../config/db');
const { validate, parseId } = require('../utils/validate');
const { asyncHandler, ApiError, ok, created } = require('../utils/http');
const { requireAuth } = require('../middleware/auth');
const { collection } = require('../utils/collection');
const { storeUserFile } = require('../utils/files');
const { detectType } = require('../utils/files');
const { uploadToMemory } = require('../middleware/security');
const { gatherProfile, listCareerRoles } = require('../services/profileData');
const { evaluateCompleteness } = require('../algorithms/portfolio');

const router = express.Router();
router.use(requireAuth);

const profileSchema = {
  full_name: { type: 'string', required: true, min: 2, max: 120, label: 'Full name' },
  professional_headline: { type: 'string', max: 180, label: 'Professional headline' },
  about_me: { type: 'text', max: 3000, label: 'About me' },
  career_summary: { type: 'text', max: 2000, label: 'Career summary' },
  country: { type: 'string', max: 80, label: 'Country' },
  city: { type: 'string', max: 80, label: 'City' },
  phone: { type: 'string', max: 30, label: 'Phone' },
  preferred_job_role: { type: 'string', max: 120, label: 'Preferred job role' },
  preferred_industry: { type: 'string', max: 120, label: 'Preferred industry' },
  preferred_location: { type: 'string', max: 120, label: 'Preferred location' },
  work_preference: { type: 'enum', enum: ['remote', 'onsite', 'hybrid', 'any'], default: 'any', label: 'Work preference' },
  experience_level: { type: 'enum', enum: ['student', 'entry', 'junior', 'mid', 'senior'], default: 'student', label: 'Experience level' },
  financial_need: { type: 'enum', enum: ['not_provided', 'none', 'moderate', 'high'], default: 'not_provided', label: 'Financial need' },
  profile_visibility: { type: 'enum', enum: ['public', 'private'], default: 'private', label: 'Profile visibility' },
  date_of_birth: { type: 'date', label: 'Date of birth' }
};

router.get('/', asyncHandler(async (req, res) => {
  const user = await one('SELECT id, full_name, email, user_type, role, date_of_birth, created_at FROM users WHERE id = ?', [req.user.id]);
  const profile = await one('SELECT * FROM user_profiles WHERE user_id = ?', [req.user.id]);
  const goals = await query('SELECT * FROM career_goals WHERE user_id = ? ORDER BY priority ASC, id ASC', [req.user.id]);
  const roles = await listCareerRoles();
  return ok(res, { user, profile: profile || null, goals, careerRoles: roles.map((r) => ({ key: r.role_key, name: r.role_name, category: r.category })) });
}));

router.put('/', asyncHandler(async (req, res) => {
  const data = validate(req.body, profileSchema);
  const { full_name, date_of_birth, ...profileFields } = data;

  await transaction(async (conn) => {
    await query('UPDATE users SET full_name = ?, date_of_birth = ? WHERE id = ?', [full_name, date_of_birth, req.user.id], conn);
    const existing = await one('SELECT id FROM user_profiles WHERE user_id = ?', [req.user.id], conn);
    const columns = Object.keys(profileFields);
    if (existing) {
      await query(
        `UPDATE user_profiles SET ${columns.map((c) => `${c} = ?`).join(', ')} WHERE user_id = ?`,
        [...columns.map((c) => profileFields[c] ?? null), req.user.id],
        conn
      );
    } else {
      await query(
        `INSERT INTO user_profiles (user_id, ${columns.join(', ')}) VALUES (?, ${columns.map(() => '?').join(', ')})`,
        [req.user.id, ...columns.map((c) => profileFields[c] ?? null)],
        conn
      );
    }
  });

  const profile = await one('SELECT * FROM user_profiles WHERE user_id = ?', [req.user.id]);
  const user = await one('SELECT id, full_name, email, user_type, role, date_of_birth FROM users WHERE id = ?', [req.user.id]);
  return ok(res, { user, profile });
}));

router.get('/completion', asyncHandler(async (req, res) => {
  const snapshot = await gatherProfile(req.user.id);
  const completeness = evaluateCompleteness(snapshot);
  return ok(res, completeness);
}));

router.post('/photo', uploadToMemory.single('photo'), asyncHandler(async (req, res) => {
  if (!req.file) throw new ApiError(400, 'Choose an image to upload.');
  const mime = detectType(req.file.buffer);
  if (!mime || !mime.startsWith('image/')) throw new ApiError(400, 'The file content is not a supported image.');

  const stored = await storeUserFile(req.user.id, req.file.buffer, mime, req.file.originalname);
  await query('UPDATE user_profiles SET profile_photo = ? WHERE user_id = ?', [stored.relative, req.user.id]);
  return ok(res, { path: stored.relative, url: `/api/uploads/${stored.relative}` });
}));

router.delete('/photo', asyncHandler(async (req, res) => {
  await query('UPDATE user_profiles SET profile_photo = NULL WHERE user_id = ?', [req.user.id]);
  return ok(res, { removed: true });
}));

router.put('/onboarding', asyncHandler(async (req, res) => {
  const data = validate(req.body, {
    step: { type: 'int', min: 1, max: 10, default: 1, label: 'Step' },
    completed: { type: 'bool', default: false, label: 'Completed' }
  });
  await query(
    `UPDATE user_profiles SET onboarding_step = ?, onboarding_completed = ? WHERE user_id = ?`,
    [data.step, data.completed ? 1 : 0, req.user.id]
  );
  if (data.completed) {
    await query(
      `INSERT INTO notifications (user_id, notification_type, title, message, link)
       SELECT ?, 'profile', 'Profile setup complete', 'Run your first portfolio analysis to see your score.', '#/analysis'
       WHERE NOT EXISTS (SELECT 1 FROM notifications WHERE user_id = ? AND notification_type = 'profile')`,
      [req.user.id, req.user.id]
    );
  }
  return ok(res, { step: data.step, completed: data.completed });
}));

router.get('/career-roles', asyncHandler(async (req, res) => {
  const roles = await listCareerRoles();
  return ok(res, roles.map((role) => ({
    key: role.role_key,
    name: role.role_name,
    category: role.category,
    description: role.description,
    minEducation: role.min_education,
    skills: role.skills
  })));
}));

// --- Career goals ----------------------------------------------------------
router.get('/goals', asyncHandler(async (req, res) => {
  const goals = await query('SELECT * FROM career_goals WHERE user_id = ? ORDER BY priority ASC, id ASC', [req.user.id]);
  return ok(res, collection({ items: goals, keyMap: {} }));
}));

router.post('/goals', asyncHandler(async (req, res) => {
  const data = validate(req.body, {
    goal_type: { type: 'enum', enum: ['job', 'internship', 'scholarship', 'freelance', 'education', 'skill_development'], required: true, label: 'Goal type' },
    goal_title: { type: 'string', required: true, max: 160, label: 'Goal title' },
    target_role_key: { type: 'string', max: 60, label: 'Target role' },
    description: { type: 'text', max: 1000, label: 'Description' },
    priority: { type: 'int', min: 1, max: 10, default: 1, label: 'Priority' }
  });
  if (data.target_role_key) {
    const role = await one('SELECT role_key FROM career_roles WHERE role_key = ?', [data.target_role_key]);
    if (!role) throw new ApiError(400, 'Unknown target role.', { target_role_key: 'Select a valid role.' });
  }
  const result = await query(
    `INSERT INTO career_goals (user_id, goal_type, goal_title, target_role_key, description, priority)
     VALUES (?,?,?,?,?,?)`,
    [req.user.id, data.goal_type, data.goal_title, data.target_role_key, data.description, data.priority]
  );
  return created(res, await one('SELECT * FROM career_goals WHERE id = ?', [result.insertId]));
}));

router.put('/goals/:id', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const existing = await one('SELECT id FROM career_goals WHERE id = ? AND user_id = ?', [id, req.user.id]);
  if (!existing) throw new ApiError(404, 'Goal not found.');
  const data = validate(req.body, {
    goal_type: { type: 'enum', enum: ['job', 'internship', 'scholarship', 'freelance', 'education', 'skill_development'], required: true, label: 'Goal type' },
    goal_title: { type: 'string', required: true, max: 160, label: 'Goal title' },
    target_role_key: { type: 'string', max: 60, label: 'Target role' },
    description: { type: 'text', max: 1000, label: 'Description' },
    priority: { type: 'int', min: 1, max: 10, default: 1, label: 'Priority' }
  });
  await query(
    `UPDATE career_goals SET goal_type = ?, goal_title = ?, target_role_key = ?, description = ?, priority = ?
     WHERE id = ? AND user_id = ?`,
    [data.goal_type, data.goal_title, data.target_role_key, data.description, data.priority, id, req.user.id]
  );
  return ok(res, await one('SELECT * FROM career_goals WHERE id = ?', [id]));
}));

router.delete('/goals/:id', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const result = await query('DELETE FROM career_goals WHERE id = ? AND user_id = ?', [id, req.user.id]);
  if (!result.affectedRows) throw new ApiError(404, 'Goal not found.');
  return ok(res, { deleted: true });
}));

module.exports = router;
