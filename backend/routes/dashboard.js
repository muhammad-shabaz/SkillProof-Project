'use strict';

const express = require('express');
const { query, one } = require('../config/db');
const { asyncHandler, ok } = require('../utils/http');
const { requireAuth } = require('../middleware/auth');
const { gatherProfile, loadCareerRole } = require('../services/profileData');
const { evaluateCompleteness, analysePortfolio } = require('../algorithms/portfolio');
const { recommendJobs, recommendScholarships } = require('../services/matching');

const router = express.Router();
router.use(requireAuth);

async function countsFor(userId) {
  const [skills, projects, certificates, education, experience, evidence, saved, applications, tasks, tasksDone, unread, portfolio] = await Promise.all([
    one('SELECT COUNT(*) AS n FROM skills WHERE user_id = ?', [userId]),
    one('SELECT COUNT(*) AS n FROM projects WHERE user_id = ?', [userId]),
    one('SELECT COUNT(*) AS n FROM certificates WHERE user_id = ?', [userId]),
    one('SELECT COUNT(*) AS n FROM education WHERE user_id = ?', [userId]),
    one('SELECT COUNT(*) AS n FROM work_experience WHERE user_id = ?', [userId]),
    one('SELECT COUNT(*) AS n FROM evidence WHERE user_id = ?', [userId]),
    one('SELECT COUNT(*) AS n FROM saved_opportunities WHERE user_id = ?', [userId]),
    one("SELECT COUNT(*) AS n FROM applications WHERE user_id = ? AND application_status NOT IN ('withdrawn','rejected')", [userId]),
    one('SELECT COUNT(*) AS n FROM learning_tasks WHERE user_id = ?', [userId]),
    one("SELECT COUNT(*) AS n FROM learning_tasks WHERE user_id = ? AND status = 'completed'", [userId]),
    one('SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND is_read = 0', [userId]),
    one('SELECT * FROM portfolios WHERE user_id = ?', [userId])
  ]);
  return {
    skills: skills.n,
    projects: projects.n,
    certificates: certificates.n,
    education: education.n,
    experience: experience.n,
    evidence: evidence.n,
    saved: saved.n,
    applications: applications.n,
    tasks: tasks.n,
    tasksCompleted: tasksDone.n,
    unreadNotifications: unread.n,
    portfolio
  };
}

async function upcomingDeadlines(userId) {
  const today = new Date().toISOString().slice(0, 10);

  const applicationRows = await query(
    `SELECT id, title, organization, deadline, application_status, opportunity_type
       FROM applications
      WHERE user_id = ? AND deadline IS NOT NULL AND deadline >= ?
      ORDER BY deadline ASC LIMIT 6`,
    [userId, today]
  );

  const savedRows = await query(
    `SELECT so.id, so.opportunity_type, so.opportunity_id,
            COALESCE(j.title, s.scholarship_name) AS title,
            COALESCE(j.company_name, s.provider) AS organization,
            COALESCE(j.deadline, s.deadline) AS deadline
       FROM saved_opportunities so
       LEFT JOIN jobs j ON so.opportunity_type = 'job' AND j.id = so.opportunity_id
       LEFT JOIN scholarships s ON so.opportunity_type = 'scholarship' AND s.id = so.opportunity_id
      WHERE so.user_id = ? AND COALESCE(j.deadline, s.deadline) >= ?
      ORDER BY COALESCE(j.deadline, s.deadline) ASC LIMIT 6`,
    [userId, today]
  );

  return [
    ...applicationRows.map((r) => ({ ...r, kind: 'application' })),
    ...savedRows.map((r) => ({ ...r, kind: 'saved' }))
  ]
    .filter((item) => item.deadline)
    .sort((a, b) => String(a.deadline).localeCompare(String(b.deadline)))
    .slice(0, 6)
    .map((item) => ({
      ...item,
      daysLeft: Math.ceil((new Date(`${item.deadline}T00:00:00Z`) - new Date(`${today}T00:00:00Z`)) / 86400000)
    }));
}

router.get('/overview', asyncHandler(async (req, res) => {
  const snapshot = await gatherProfile(req.user.id);
  const counts = await countsFor(req.user.id);
  const completeness = evaluateCompleteness(snapshot);
  const role = snapshot.primaryGoal && snapshot.primaryGoal.target_role_key
    ? await loadCareerRole(snapshot.primaryGoal.target_role_key) : null;

  const [jobs, scholarships, deadlines, notifications, applications, skillCategories, levels, evidenceTypes] = await Promise.all([
    recommendJobs(req.user.id, { snapshot }).catch(() => []),
    recommendScholarships(req.user.id, { snapshot }).catch(() => []),
    upcomingDeadlines(req.user.id),
    query('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 5', [req.user.id]),
    query('SELECT application_status, COUNT(*) AS n FROM applications WHERE user_id = ? GROUP BY application_status', [req.user.id]),
    query('SELECT skill_category AS category, COUNT(*) AS n FROM skills WHERE user_id = ? GROUP BY skill_category ORDER BY n DESC', [req.user.id]),
    query('SELECT proficiency_level AS level, COUNT(*) AS n FROM skills WHERE user_id = ? GROUP BY proficiency_level', [req.user.id]),
    query('SELECT evidence_type AS type, COUNT(*) AS n FROM evidence WHERE user_id = ? GROUP BY evidence_type', [req.user.id])
  ]);

  const analysis = analysePortfolio(snapshot, role);
  const eligibleJobs = jobs.filter((j) => j.match.eligibility === 'eligible').length;
  const eligibleScholarships = scholarships.filter((s) => s.match.eligible).length;

  const LEVEL_ORDER = ['beginner', 'intermediate', 'advanced', 'expert'];
  const levelMap = Object.fromEntries(levels.map((l) => [l.level, l.n]));

  return ok(res, {
    counts: {
      ...counts,
      portfolio: counts.portfolio ? {
        id: counts.portfolio.id,
        slug: counts.portfolio.slug,
        isPublished: Boolean(counts.portfolio.is_published),
        template: counts.portfolio.template_name,
        views: counts.portfolio.view_count
      } : null
    },
    scores: {
      completeness: completeness.score,
      evidence: analysis.scores.evidence,
      skillReadiness: analysis.scores.skillReadiness,
      goalMatch: analysis.scores.goalMatch,
      overall: analysis.overall
    },
    targetRole: role ? { key: role.role_key, name: role.role_name } : null,
    jobMatches: { total: jobs.length, eligible: eligibleJobs },
    scholarshipMatches: { total: scholarships.length, eligible: eligibleScholarships },
    charts: {
      completeness: completeness.sections.map((s) => ({ label: s.label, percent: s.percent, earned: s.earned, max: s.max })),
      skillCategories: skillCategories.map((r) => ({ label: r.category, value: r.n })),
      skillLevels: LEVEL_ORDER.map((level) => ({ label: level, value: levelMap[level] || 0 })),
      evidenceTypes: evidenceTypes.map((r) => ({ label: r.type.replace('_', ' '), value: r.n })),
      applicationFunnel: applications.map((r) => ({ label: r.application_status, value: r.n }))
    },
    nextActions: analysis.recommendations.slice(0, 5),
    deadlines,
    recentActivity: notifications.map((n) => ({
      id: n.id, title: n.title, message: n.message, type: n.notification_type, at: n.created_at, read: Boolean(n.is_read), link: n.link
    })),
    onboarding: {
      completed: Boolean(snapshot.profile && snapshot.profile.onboarding_completed),
      hasCoreData: snapshot.skills.length > 0 && (snapshot.education.length > 0 || snapshot.experience.length > 0),
      step: snapshot.profile ? snapshot.profile.onboarding_step : 1
    }
  });
}));

router.get('/portfolio-summary', asyncHandler(async (req, res) => {
  const snapshot = await gatherProfile(req.user.id);
  const completeness = evaluateCompleteness(snapshot);
  return ok(res, {
    completeness,
    counts: {
      skills: snapshot.skills.length,
      projects: snapshot.projects.length,
      certificates: snapshot.certificates.length,
      evidence: snapshot.evidence.length,
      education: snapshot.education.length,
      experience: snapshot.experience.length,
      achievements: snapshot.achievements.length,
      links: snapshot.links.length
    }
  });
}));

router.get('/opportunity-summary', asyncHandler(async (req, res) => {
  const [saved, jobs, scholarships] = await Promise.all([
    one('SELECT COUNT(*) AS n FROM saved_opportunities WHERE user_id = ?', [req.user.id]),
    one('SELECT COUNT(*) AS n FROM job_matches WHERE user_id = ?', [req.user.id]),
    one('SELECT COUNT(*) AS n FROM scholarship_matches WHERE user_id = ?', [req.user.id])
  ]);
  return ok(res, { saved: saved.n, evaluatedJobs: jobs.n, evaluatedScholarships: scholarships.n });
}));

router.get('/application-summary', asyncHandler(async (req, res) => {
  const rows = await query(
    'SELECT application_status, COUNT(*) AS n FROM applications WHERE user_id = ? GROUP BY application_status',
    [req.user.id]
  );
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = await one(
    "SELECT COUNT(*) AS n FROM applications WHERE user_id = ? AND deadline IS NOT NULL AND deadline >= ? AND application_status NOT IN ('accepted','rejected','withdrawn')",
    [req.user.id, today]
  );
  const overdue = await one(
    "SELECT COUNT(*) AS n FROM applications WHERE user_id = ? AND deadline IS NOT NULL AND deadline < ? AND application_status NOT IN ('accepted','rejected','withdrawn')",
    [req.user.id, today]
  );
  return ok(res, { byStatus: rows, upcoming: upcoming.n, overdue: overdue.n });
}));

module.exports = router;
