'use strict';

const express = require('express');
const { query, one } = require('../config/db');
const { validate } = require('../utils/validate');
const { asyncHandler, ok, parseJson } = require('../utils/http');
const { requireAuth } = require('../middleware/auth');
const { gatherProfile, loadCareerRole } = require('../services/profileData');
const { analysePortfolio } = require('../algorithms/portfolio');
const { generateGapReport, latestGapReport } = require('../services/gapService');

const router = express.Router();
router.use(requireAuth);

async function runAnalysis(userId, roleKeyOverride) {
  const snapshot = await gatherProfile(userId);
  const roleKey = roleKeyOverride || (snapshot.primaryGoal && snapshot.primaryGoal.target_role_key) || null;
  const role = roleKey ? await loadCareerRole(roleKey) : null;
  const analysis = analysePortfolio(snapshot, role);

  const { completeness, evidence, goal, ...summary } = analysis;
  const result = await query(
    `INSERT INTO portfolio_analyses
      (user_id, portfolio_id, overall_score, completeness_score, evidence_score, skill_score, goal_match_score, analysis_result, analysis_details)
     VALUES (?,?,?,?,?,?,?,?,?)`,
    [
      userId,
      snapshot.portfolio ? snapshot.portfolio.id : null,
      analysis.overall,
      analysis.scores.completeness,
      analysis.scores.evidence,
      analysis.scores.skillReadiness,
      analysis.scores.goalMatch,
      JSON.stringify({ ...summary, scores: analysis.scores, recommendations: analysis.recommendations }),
      JSON.stringify({
        completeness,
        evidence,
        goal,
        overallWeights: analysis.overallWeights,
        skills: snapshot.skills.map((s) => ({ name: s.skill_name, level: s.proficiency_level, category: s.skill_category }))
      })
    ]
  );

  return {
    id: result.insertId,
    generatedAt: new Date().toISOString(),
    targetRole: role ? { key: role.role_key, name: role.role_name } : null,
    ...analysis
  };
}

router.post('/portfolio', asyncHandler(async (req, res) => {
  const data = validate(req.body, { role_key: { type: 'string', max: 60, label: 'Target role' } });
  if (data.role_key) {
    const role = await one('SELECT role_key FROM career_roles WHERE role_key = ?', [data.role_key]);
    if (!role) throw new (require('../utils/http').ApiError)(400, 'Unknown target role.');
  }
  const analysis = await runAnalysis(req.user.id, data.role_key);
  return ok(res, analysis);
}));

router.get('/portfolio/latest', asyncHandler(async (req, res) => {
  const row = await one(
    `SELECT * FROM portfolio_analyses WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 1`,
    [req.user.id]
  );
  const snapshot = await gatherProfile(req.user.id);
  if (!row) {
    return ok(res, { analysis: null, hasData: snapshot.skills.length > 0 || snapshot.projects.length > 0 });
  }
  const result = parseJson(row.analysis_result, {});
  const details = parseJson(row.analysis_details, {});
  return ok(res, {
    analysis: {
      id: row.id,
      generatedAt: row.created_at,
      overall: row.overall_score,
      scores: {
        completeness: row.completeness_score,
        evidence: row.evidence_score,
        skillReadiness: row.skill_score,
        goalMatch: row.goal_match_score,
        projectStrength: details.completeness
          ? (details.completeness.sections.find((s) => s.key === 'projects') || {}).percent || 0
          : 0
      },
      recommendations: result.recommendations || [],
      summary: result.summary || '',
      ...details
    }
  });
}));

router.post('/skill-gaps', asyncHandler(async (req, res) => {
  const data = validate(req.body, { role_key: { type: 'string', max: 60, label: 'Target role' } });
  const { gap, tasks, createdTasks } = await generateGapReport(req.user.id, data.role_key);
  return ok(res, { ...gap, tasksCreated: createdTasks || 0, tasks });
}));

router.get('/skill-gaps', asyncHandler(async (req, res) => {
  const latest = await latestGapReport(req.user.id);
  if (!latest) return ok(res, { report: null, tasks: [] });
  return ok(res, {
    report: {
      id: latest.report.id,
      readinessScore: latest.report.readiness_score,
      targetRoleKey: latest.report.target_role_key,
      missingSkills: parseJson(latest.report.missing_skills, []),
      weakSkills: parseJson(latest.report.weak_skills, []),
      summary: latest.report.improvement_summary,
      generatedAt: latest.report.created_at
    },
    tasks: latest.tasks
  });
}));

module.exports = { router, runAnalysis };
