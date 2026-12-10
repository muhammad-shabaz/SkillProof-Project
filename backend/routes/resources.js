'use strict';

const express = require('express');
const { libraryRouter } = require('../services/library');
const { query, one, transaction } = require('../config/db');
const { asyncHandler, ApiError, ok } = require('../utils/http');
const { parseId } = require('../utils/validate');
const { requireAuth } = require('../middleware/auth');
const { uploadToMemory } = require('../middleware/security');
const { detectType, storeUserFile, removeUserFile } = require('../utils/files');

const educationSchema = {
  institution: { type: 'string', required: true, max: 180, label: 'Institution' },
  degree: { type: 'string', required: true, max: 160, label: 'Degree' },
  field_of_study: { type: 'string', max: 160, label: 'Field of study' },
  degree_level: { type: 'enum', enum: ['high_school', 'diploma', 'undergraduate', 'masters', 'phd', 'other'], default: 'undergraduate', label: 'Degree level' },
  start_date: { type: 'date', label: 'Start date' },
  end_date: { type: 'date', label: 'End date' },
  education_status: { type: 'enum', enum: ['ongoing', 'completed', 'incomplete'], default: 'ongoing', label: 'Status' },
  gpa: { type: 'number', min: 0, max: 100, label: 'GPA' },
  grading_scale: { type: 'number', min: 1, max: 100, default: 4, label: 'Grading scale' },
  academic_description: { type: 'text', max: 2000, label: 'Description' },
  academic_achievements: { type: 'text', max: 2000, label: 'Academic achievements' }
};

const skillSchema = {
  skill_name: { type: 'string', required: true, max: 100, label: 'Skill name' },
  skill_category: { type: 'string', max: 80, default: 'General', label: 'Category' },
  proficiency_level: { type: 'enum', enum: ['beginner', 'intermediate', 'advanced', 'expert'], default: 'beginner', label: 'Proficiency' },
  experience_months: { type: 'int', min: 0, max: 720, default: 0, label: 'Experience (months)' },
  last_used: { type: 'date', label: 'Last used' },
  description: { type: 'text', max: 1500, label: 'Description' }
};

const projectSchema = {
  project_name: { type: 'string', required: true, max: 180, label: 'Project name' },
  description: { type: 'text', max: 4000, label: 'Description' },
  technologies: { type: 'string', max: 500, label: 'Technologies' },
  project_category: { type: 'string', max: 80, label: 'Category' },
  project_role: { type: 'string', max: 120, label: 'Your role' },
  start_date: { type: 'date', label: 'Start date' },
  end_date: { type: 'date', label: 'Completion date' },
  project_url: { type: 'url', label: 'Project URL' },
  github_url: { type: 'url', label: 'GitHub URL' },
  live_demo_url: { type: 'url', label: 'Live demo URL' }
};

const certificateSchema = {
  certificate_name: { type: 'string', required: true, max: 180, label: 'Certificate name' },
  issuing_organization: { type: 'string', required: true, max: 180, label: 'Issuing organization' },
  issue_date: { type: 'date', label: 'Issue date' },
  expiration_date: { type: 'date', label: 'Expiration date' },
  credential_id: { type: 'string', max: 160, label: 'Credential ID' },
  credential_url: { type: 'url', label: 'Credential URL' }
};

const experienceSchema = {
  organization: { type: 'string', required: true, max: 180, label: 'Organization' },
  job_title: { type: 'string', required: true, max: 160, label: 'Job title' },
  employment_type: { type: 'enum', enum: ['full_time', 'part_time', 'internship', 'freelance', 'volunteer', 'contract'], default: 'internship', label: 'Employment type' },
  location: { type: 'string', max: 120, label: 'Location' },
  start_date: { type: 'date', label: 'Start date' },
  end_date: { type: 'date', label: 'End date' },
  responsibilities: { type: 'text', max: 4000, label: 'Responsibilities' },
  achievements: { type: 'text', max: 4000, label: 'Achievements' },
  skills_used: { type: 'string', max: 500, label: 'Skills used' }
};

const achievementSchema = {
  achievement_title: { type: 'string', required: true, max: 180, label: 'Title' },
  category: { type: 'enum', enum: ['academic', 'award', 'competition', 'publication', 'volunteer', 'leadership', 'other'], default: 'other', label: 'Category' },
  description: { type: 'text', max: 3000, label: 'Description' },
  achievement_date: { type: 'date', label: 'Date' },
  evidence_url: { type: 'url', label: 'Evidence URL' }
};

const linkSchema = {
  platform: { type: 'enum', enum: ['linkedin', 'github', 'upwork', 'behance', 'dribbble', 'website', 'kaggle', 'stackoverflow', 'other'], required: true, label: 'Platform' },
  profile_url: { type: 'url', required: true, label: 'Profile URL' }
};

const educationRouter = libraryRouter({ table: 'education', schema: educationSchema, orderBy: 'start_date DESC, id DESC' });
const skillsRouter = libraryRouter({
  table: 'skills',
  schema: skillSchema,
  orderBy: 'skill_name ASC',
  listExtras: async (rows) => {
    if (!rows.length) return { evidenceCounts: {} };
    const ids = rows.map((r) => r.id);
    const counts = await query(
      `SELECT skill_id, COUNT(*) AS total FROM skill_evidence WHERE skill_id IN (${ids.map(() => '?').join(',')}) GROUP BY skill_id`,
      ids
    );
    const evidenceCounts = {};
    for (const row of counts) evidenceCounts[row.skill_id] = row.total;
    return { evidenceCounts };
  }
});
const projectsRouter = libraryRouter({ table: 'projects', schema: projectSchema, orderBy: 'COALESCE(end_date, start_date) DESC, id DESC' });
const certificatesRouter = libraryRouter({ table: 'certificates', schema: certificateSchema, orderBy: 'issue_date DESC, id DESC' });
const experienceRouter = libraryRouter({ table: 'work_experience', schema: experienceSchema, orderBy: 'start_date DESC, id DESC' });
const achievementsRouter = libraryRouter({ table: 'achievements', schema: achievementSchema, orderBy: 'achievement_date DESC, id DESC' });
const linksRouter = libraryRouter({
  table: 'professional_links',
  schema: linkSchema,
  orderBy: 'id ASC',
  afterCreate: async (id, data, userId) => {
    const existing = await one('SELECT id FROM evidence WHERE user_id = ? AND source_ref = ?', [userId, `link:${id}`]);
    if (!existing) {
      await query(
        `INSERT INTO evidence (user_id, evidence_type, title, external_url, source_ref, verification_status)
         VALUES (?, 'external_link', ?, ?, ?, 'unverified')`,
        [userId, `${data.platform} profile`, data.profile_url, `link:${id}`]
      );
    }
  }
});

/**
 * Attach an uploaded document (transcript, certificate, project screenshot)
 * to an owned library record. Files live outside the web root and are only
 * served through the authenticated upload endpoint.
 */
function attachmentRoute({ table, column, field }) {
  const router = express.Router();
  router.put('/:id/:field', requireAuth, uploadToMemory.single('file'), asyncHandler(async (req, res) => {
    if (req.params.field !== field) throw new ApiError(404, 'Unknown attachment type.');
    if (!req.file) throw new ApiError(400, 'Choose a file to upload.');
    const mime = detectType(req.file.buffer);
    if (!mime) throw new ApiError(400, 'Unsupported file content. Upload a PDF, JPEG or PNG.');
    const id = parseId(req.params.id);
    const row = await one(`SELECT * FROM ${table} WHERE id = ? AND user_id = ?`, [id, req.user.id]);
    if (!row) throw new ApiError(404, 'Record not found.');
    const stored = await storeUserFile(req.user.id, req.file.buffer, mime, req.file.originalname);
    await query(`UPDATE ${table} SET ${column} = ? WHERE id = ? AND user_id = ?`, [stored.relative, id, req.user.id]);
    if (row[column]) await removeUserFile(row[column]);
    return ok(res, { path: stored.relative, url: `/api/uploads/${stored.relative}` });
  }));
  return router;
}

module.exports = {
  routers: {
    education: educationRouter,
    skills: skillsRouter,
    projects: projectsRouter,
    certificates: certificatesRouter,
    experience: experienceRouter,
    achievements: achievementsRouter,
    links: linksRouter
  },
  schemas: { educationSchema, skillSchema, projectSchema, certificateSchema, experienceSchema, achievementSchema, linkSchema },
  attachmentRoute
};
