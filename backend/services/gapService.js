'use strict';

const { query, one } = require('../config/db');
const { gatherProfile, loadCareerRole } = require('./profileData');
const { analyseSkillGaps } = require('../algorithms/skillGap');

/** Persist a skill-gap report and sync its roadmap tasks (idempotent by title). */
async function generateGapReport(userId, roleKeyOverride = null) {
  const snapshot = await gatherProfile(userId);
  const roleKey = roleKeyOverride || (snapshot.primaryGoal && snapshot.primaryGoal.target_role_key) || null;
  const role = roleKey ? await loadCareerRole(roleKey) : null;

  if (!role) {
    return { gap: analyseSkillGaps(snapshot, null), report: null, tasks: [], role: null };
  }

  const gap = analyseSkillGaps(snapshot, role);
  const goal = snapshot.goals.find((g) => g.target_role_key === role.role_key) || snapshot.primaryGoal;

  const result = await query(
    `INSERT INTO skill_gap_reports
      (user_id, career_goal_id, target_role_key, readiness_score, missing_skills, weak_skills, improvement_summary)
     VALUES (?,?,?,?,?,?,?)`,
    [userId, goal ? goal.id : null, role.role_key, gap.readinessScore,
      JSON.stringify(gap.missingSkills), JSON.stringify(gap.weakSkills), gap.summary]
  );
  const reportId = result.insertId;

  const existing = await query('SELECT task_title FROM learning_tasks WHERE user_id = ?', [userId]);
  const existingTitles = new Set(existing.map((r) => r.task_title));

  let created = 0;
  for (const task of gap.roadmapTasks) {
    if (existingTitles.has(task.taskTitle)) continue;
    await query(
      `INSERT INTO learning_tasks
        (user_id, skill_gap_report_id, skill_name, task_title, description, task_type, priority,
         resource_url, estimated_duration, status)
       VALUES (?,?,?,?,?,?,?,?,?, 'pending')`,
      [userId, reportId, task.skillName, task.taskTitle, task.description, task.taskType,
        task.priority, task.resourceUrl, task.estimatedDuration]
    );
    created += 1;
  }

  const tasks = await query('SELECT * FROM learning_tasks WHERE user_id = ? ORDER BY id ASC', [userId]);
  return { gap, report: { ...result, id: reportId }, tasks, role, createdTasks: created };
}

async function latestGapReport(userId) {
  const report = await one('SELECT * FROM skill_gap_reports WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 1', [userId]);
  if (!report) return null;
  const tasks = await query('SELECT * FROM learning_tasks WHERE user_id = ? ORDER BY id ASC', [userId]);
  return { report, tasks };
}

module.exports = { generateGapReport, latestGapReport };
