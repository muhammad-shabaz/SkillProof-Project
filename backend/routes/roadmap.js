'use strict';

const express = require('express');
const { query, one } = require('../config/db');
const { validate, parseId } = require('../utils/validate');
const { asyncHandler, ApiError, ok, created } = require('../utils/http');
const { requireAuth } = require('../middleware/auth');
const { generateGapReport } = require('../services/gapService');

const router = express.Router();
router.use(requireAuth);

async function taskSummary(userId) {
  const rows = await query('SELECT * FROM learning_tasks WHERE user_id = ? ORDER BY FIELD(status, "in_progress","pending","completed"), FIELD(priority, "high","medium","low"), id ASC', [userId]);
  const total = rows.length;
  const completed = rows.filter((r) => r.status === 'completed').length;
  const inProgress = rows.filter((r) => r.status === 'in_progress').length;
  return {
    items: rows,
    stats: {
      total,
      completed,
      inProgress,
      pending: total - completed - inProgress,
      progressPercent: total ? Math.round((completed / total) * 100) : 0
    }
  };
}

router.get('/', asyncHandler(async (req, res) => {
  return ok(res, await taskSummary(req.user.id));
}));

router.post('/generate', asyncHandler(async (req, res) => {
  const data = validate(req.body, { role_key: { type: 'string', max: 60, label: 'Target role' } });
  const { gap, createdTasks } = await generateGapReport(req.user.id, data.role_key);
  const summary = await taskSummary(req.user.id);
  return ok(res, {
    tasksCreated: createdTasks || 0,
    role: gap.targetRoleName,
    readinessScore: gap.readinessScore,
    ...summary
  });
}));

router.post('/tasks', asyncHandler(async (req, res) => {
  const data = validate(req.body, {
    task_title: { type: 'string', required: true, max: 200, label: 'Task title' },
    description: { type: 'text', max: 2000, label: 'Description' },
    skill_name: { type: 'string', max: 100, label: 'Skill' },
    task_type: { type: 'enum', enum: ['learn', 'build', 'evidence', 'certificate', 'portfolio', 'custom'], default: 'custom', label: 'Task type' },
    priority: { type: 'enum', enum: ['high', 'medium', 'low'], default: 'medium', label: 'Priority' },
    resource_url: { type: 'url', label: 'Resource URL' },
    estimated_duration: { type: 'string', max: 60, label: 'Estimated duration' }
  });
  const result = await query(
    `INSERT INTO learning_tasks
      (user_id, skill_name, task_title, description, task_type, priority, resource_url, estimated_duration)
     VALUES (?,?,?,?,?,?,?,?)`,
    [req.user.id, data.skill_name, data.task_title, data.description, data.task_type, data.priority,
      data.resource_url, data.estimated_duration]
  );
  return created(res, await one('SELECT * FROM learning_tasks WHERE id = ?', [result.insertId]));
}));

router.put('/tasks/:id', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const existing = await one('SELECT * FROM learning_tasks WHERE id = ? AND user_id = ?', [id, req.user.id]);
  if (!existing) throw new ApiError(404, 'Task not found.');

  const data = validate(req.body, {
    status: { type: 'enum', enum: ['pending', 'in_progress', 'completed'], label: 'Status' },
    task_title: { type: 'string', max: 200, label: 'Task title' },
    description: { type: 'text', max: 2000, label: 'Description' },
    priority: { type: 'enum', enum: ['high', 'medium', 'low'], label: 'Priority' },
    resource_url: { type: 'url', label: 'Resource URL' },
    estimated_duration: { type: 'string', max: 60, label: 'Estimated duration' }
  });

  const status = data.status || existing.status;
  await query(
    `UPDATE learning_tasks SET status = ?, task_title = ?, description = ?, priority = ?, resource_url = ?,
       estimated_duration = ?, completed_at = ? WHERE id = ? AND user_id = ?`,
    [
      status,
      data.task_title || existing.task_title,
      data.description !== null && data.description !== undefined ? data.description : existing.description,
      data.priority || existing.priority,
      data.resource_url !== null && data.resource_url !== undefined ? data.resource_url : existing.resource_url,
      data.estimated_duration || existing.estimated_duration,
      status === 'completed' ? (existing.completed_at || new Date()) : null,
      id, req.user.id
    ]
  );
  return ok(res, await one('SELECT * FROM learning_tasks WHERE id = ?', [id]));
}));

router.delete('/tasks/:id', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const result = await query('DELETE FROM learning_tasks WHERE id = ? AND user_id = ?', [id, req.user.id]);
  if (!result.affectedRows) throw new ApiError(404, 'Task not found.');
  return ok(res, { deleted: true });
}));

module.exports = router;
