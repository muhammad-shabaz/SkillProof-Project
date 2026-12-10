'use strict';

const { evidenceStrength, levelRank, skillMatches } = require('./skills');

/**
 * Skill-gap engine.
 *
 * Compares the skills a target role requires with what the profile actually
 * contains, then produces prioritised, actionable recommendations and roadmap
 * tasks. Nothing here is random: every gap maps to a role requirement.
 */

function priorityFor(importance) {
  if (importance >= 3) return 'high';
  if (importance === 2) return 'medium';
  return 'low';
}

function categoryFor(gap) {
  if (gap.status === 'missing') return 'learn_skill';
  if (gap.status === 'below_level') return 'improve_skill';
  if (gap.status === 'no_evidence') return 'add_evidence';
  return 'improve_skill';
}

function recommendationFor(gap, role) {
  const isNew = gap.status === 'missing';
  const learningAction = isNew
    ? `Work through a structured introduction to ${gap.skill} and complete at least two guided exercises.`
    : `Practise ${gap.skill} beyond ${gap.currentLevel || 'your current level'} with focused, reviewable work.`;
  const practicalProject = isNew
    ? `Build a small ${gap.skill} project that solves a real problem, publish the code and write a short README.`
    : `Extend an existing project so it demonstrably applies ${gap.skill} at ${gap.requiredLevel} level.`;
  return {
    skill: gap.skill,
    category: categoryFor(gap),
    status: gap.status,
    whyItMatters: `${role.role_name} roles list ${gap.skill} as a ${gap.requirementType} skill, expected at ${gap.requiredLevel} level or above.`,
    currentStatus: gap.status === 'missing'
      ? 'Not listed in your profile.'
      : `Listed as ${gap.currentLevel}${gap.evidenceLevel === 0 ? ' with no supporting evidence' : ` with ${gap.evidenceLabel.toLowerCase()}`}.`,
    requiredLevel: gap.requiredLevel,
    priority: priorityFor(gap.importance),
    learningAction,
    practicalProject,
    evidenceToCreate: isNew
      ? `A shipped ${gap.skill} project plus a certificate or written walkthrough you can attach to your portfolio.`
      : `Attach an existing ${gap.skill} project, certificate or work sample to this skill in your Evidence Library.`,
    resourceUrl: gap.resourceUrl || null
  };
}

/**
 * @param {object} snapshot gatherProfile() result
 * @param {object} role career role with `skills` array
 */
function analyseSkillGaps(snapshot, role) {
  if (!role) {
    return {
      configured: false,
      targetRoleKey: null,
      targetRoleName: null,
      readinessScore: 0,
      gaps: [],
      recommendations: [],
      missingSkills: [],
      weakSkills: [],
      summary: 'Choose a target role in your career goals to generate a skill gap report.',
      roadmapTasks: []
    };
  }

  const gaps = [];
  let totalWeight = 0;
  let earnedWeight = 0;

  for (const requirement of role.skills) {
    const weight = requirement.importance || 1;
    totalWeight += weight;
    const userSkill = snapshot.skills.find((s) => skillMatches(s.skill_name, requirement.skill_name));

    if (!userSkill) {
      gaps.push({
        skill: requirement.skill_name,
        requirementType: requirement.requirement_type,
        importance: requirement.importance,
        requiredLevel: requirement.min_proficiency,
        currentLevel: null,
        evidenceLevel: 0,
        evidenceLabel: 'No evidence',
        status: 'missing',
        resourceUrl: requirement.resource_url,
        reason: 'This skill does not appear anywhere in your profile.'
      });
      continue;
    }

    const strength = evidenceStrength(userSkill.evidence || []);
    const meetsLevel = levelRank(userSkill.proficiency_level) >= levelRank(requirement.min_proficiency);
    const hasEvidence = strength.level > 0;

    if (meetsLevel && hasEvidence) {
      earnedWeight += weight;
      continue;
    }

    const status = !meetsLevel ? 'below_level' : 'no_evidence';
    gaps.push({
      skill: requirement.skill_name,
      requirementType: requirement.requirement_type,
      importance: requirement.importance,
      requiredLevel: requirement.min_proficiency,
      currentLevel: userSkill.proficiency_level,
      evidenceLevel: strength.level,
      evidenceLabel: strength.label,
      status,
      resourceUrl: requirement.resource_url,
      reason: status === 'below_level'
        ? `Your proficiency is ${userSkill.proficiency_level}, below the ${requirement.min_proficiency} level this role expects.`
        : 'You meet the expected level but have no supporting evidence for this skill.'
    });
  }

  const readinessScore = totalWeight ? Math.round((earnedWeight / totalWeight) * 100) : 0;
  const recommendations = gaps
    .slice()
    .sort((a, b) => b.importance - a.importance || (a.status === 'missing' ? -1 : 1))
    .map((gap) => recommendationFor(gap, role));

  const missingSkills = gaps.filter((g) => g.status === 'missing').map((g) => g.skill);
  const weakSkills = gaps.filter((g) => g.status !== 'missing').map((g) => g.skill);

  const summary = gaps.length
    ? `${readinessScore}% of the weighted requirements for ${role.role_name} are met. ${missingSkills.length} skill${missingSkills.length === 1 ? '' : 's'} missing, ${weakSkills.length} need reinforcement.`
    : `All weighted requirements for ${role.role_name} are currently met. Continue strengthening evidence.`;

  return {
    configured: true,
    targetRoleKey: role.role_key,
    targetRoleName: role.role_name,
    readinessScore,
    gaps,
    recommendations,
    missingSkills,
    weakSkills,
    summary,
    roadmapTasks: buildRoadmapTasks(recommendations, role)
  };
}

/** Convert recommendations into concrete, trackable roadmap tasks. */
function buildRoadmapTasks(recommendations, role) {
  const tasks = [];
  for (const rec of recommendations) {
    const base = rec.skill.replace(/\s+/g, '-').toLowerCase();
    if (rec.category === 'learn_skill') {
      tasks.push({
        key: `${base}-learn`,
        skillName: rec.skill,
        taskTitle: `Learn ${rec.skill} fundamentals`,
        description: rec.learningAction,
        taskType: 'learn',
        priority: rec.priority,
        estimatedDuration: rec.priority === 'high' ? '2–3 weeks' : '1–2 weeks',
        resourceUrl: rec.resourceUrl
      });
      tasks.push({
        key: `${base}-build`,
        skillName: rec.skill,
        taskTitle: `Build a ${rec.skill} project`,
        description: rec.practicalProject,
        taskType: 'build',
        priority: rec.priority,
        estimatedDuration: '2–4 weeks',
        resourceUrl: rec.resourceUrl
      });
      tasks.push({
        key: `${base}-evidence`,
        skillName: rec.skill,
        taskTitle: `Publish and attach ${rec.skill} evidence`,
        description: rec.evidenceToCreate,
        taskType: 'evidence',
        priority: rec.priority,
        estimatedDuration: '3–5 days',
        resourceUrl: null
      });
    } else {
      tasks.push({
        key: `${base}-improve`,
        skillName: rec.skill,
        taskTitle: `Strengthen ${rec.skill} evidence`,
        description: rec.learningAction,
        taskType: 'evidence',
        priority: rec.priority,
        estimatedDuration: '1 week',
        resourceUrl: rec.resourceUrl
      });
      tasks.push({
        key: `${base}-portfolio`,
        skillName: rec.skill,
        taskTitle: `Add ${rec.skill} to your portfolio`,
        description: rec.practicalProject,
        taskType: 'portfolio',
        priority: rec.priority,
        estimatedDuration: '2–3 days',
        resourceUrl: null
      });
    }
  }
  tasks.push({
    key: 'portfolio-review',
    skillName: null,
    taskTitle: `Review your portfolio against ${role.role_name} requirements`,
    description: 'Re-run the portfolio analysis after completing roadmap tasks and check that every core skill has evidence.',
    taskType: 'portfolio',
    priority: 'medium',
    estimatedDuration: '30 minutes',
    resourceUrl: null
  });
  return tasks;
}

module.exports = { analyseSkillGaps, buildRoadmapTasks, recommendationFor, priorityFor };
