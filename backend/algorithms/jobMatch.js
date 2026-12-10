'use strict';

const { skillMatches, levelRank, evidenceStrength } = require('./skills');
const { highestEducationLevel } = require('../services/profileData');

/**
 * Job matching engine.
 *
 * Weighted, documented and configurable. Required skills dominate the score,
 * but mandatory requirements and education are evaluated separately so a high
 * percentage can never hide an unmet hard requirement.
 */
const DEFAULT_WEIGHTS = {
  requiredSkills: 40,
  preferredSkills: 15,
  education: 15,
  experience: 10,
  goalRelevance: 10,
  preferences: 10
};

const EDUCATION_RANK = { none: 0, high_school: 1, diploma: 2, undergraduate: 3, masters: 4, phd: 5 };

function monthsBetween(start, end) {
  if (!start) return 0;
  const from = new Date(start);
  const to = end ? new Date(end) : new Date();
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) return 0;
  return Math.max(0, Math.round((to - from) / (1000 * 60 * 60 * 24 * 30.44)));
}

function totalExperienceMonths(experience) {
  return experience.reduce((sum, row) => sum + monthsBetween(row.start_date, row.end_date), 0);
}

function locationMatches(job, profile) {
  if (job.work_type === 'remote') return { score: 1, note: 'The role is remote.' };
  const preferred = (profile && profile.preferred_location) || '';
  if (!preferred) return { score: 0.6, note: 'No preferred location set, so location was weighted neutrally.' };
  const haystack = `${job.location || ''} ${job.work_type || ''}`.toLowerCase();
  if (haystack.includes(preferred.toLowerCase())) {
    return { score: 1, note: `The role is located in your preferred area (${preferred}).` };
  }
  return { score: 0.35, note: `The role is in ${job.location || 'an unlisted location'}, outside your preferred ${preferred}.` };
}

function workTypeScore(job, profile) {
  const pref = (profile && profile.work_preference) || 'any';
  if (pref === 'any' || job.work_type === 'any') return { score: 0.7, note: 'No strict work-arrangement preference.' };
  if (pref === job.work_type) return { score: 1, note: `Matches your ${pref} preference.` };
  return { score: 0.3, note: `The role is ${job.work_type} but you prefer ${pref}.` };
}

function evaluateSkillRequirement(requirement, snapshot) {
  const userSkill = snapshot.skills.find((s) => skillMatches(s.skill_name, requirement.skill_name));
  if (!userSkill) {
    return { matched: false, credit: 0, skill: requirement.skill_name, requirement };
  }
  const adequate = levelRank(userSkill.proficiency_level) >= levelRank(requirement.min_proficiency);
  const evidenceLevel = evidenceStrength(userSkill.evidence || []).level;
  const credit = adequate ? 1 : 0.6;
  return {
    matched: true,
    credit,
    adequate,
    evidenceLevel,
    skill: requirement.skill_name,
    userSkill: userSkill.skill_name,
    proficiency: userSkill.proficiency_level,
    requiredLevel: requirement.min_proficiency,
    requirement
  };
}

/**
 * @param {object} snapshot gatherProfile()
 * @param {object} job jobs row
 * @param {Array} requirements job_required_skills rows
 * @param {object} options { weights, goalSkillNames }
 */
function evaluateJob(snapshot, job, requirements, options = {}) {
  const weights = { ...DEFAULT_WEIGHTS, ...(options.weights || {}) };
  const required = requirements.filter((r) => r.requirement_type === 'required');
  const preferred = requirements.filter((r) => r.requirement_type === 'preferred');

  const requiredResults = required.map((r) => evaluateSkillRequirement(r, snapshot));
  const preferredResults = preferred.map((r) => evaluateSkillRequirement(r, snapshot));

  const requiredRatio = required.length
    ? requiredResults.reduce((sum, r) => sum + r.credit, 0) / required.length
    : 1;
  const preferredRatio = preferred.length
    ? preferredResults.reduce((sum, r) => sum + r.credit, 0) / preferred.length
    : 1;

  const matchedSkills = [...requiredResults, ...preferredResults].filter((r) => r.matched).map((r) => r.skill);
  const missingRequired = requiredResults.filter((r) => !r.matched);
  const belowLevel = requiredResults.filter((r) => r.matched && !r.adequate);
  const missingPreferred = preferredResults.filter((r) => !r.matched);

  // Education ---------------------------------------------------------------
  const userLevel = highestEducationLevel(snapshot.education);
  const userRank = EDUCATION_RANK[userLevel] ?? -1;
  const requiredRank = EDUCATION_RANK[job.min_education] ?? 0;
  let educationScore = 1;
  let educationNote;
  if (job.min_education === 'none' || requiredRank === 0) {
    educationScore = 1;
    educationNote = 'No formal education requirement.';
  } else if (userRank < 0) {
    educationScore = 0;
    educationNote = 'No education record found, so the education requirement cannot be verified.';
  } else if (userRank >= requiredRank) {
    educationScore = 1;
    educationNote = `Your highest level (${userLevel.replace('_', ' ')}) meets or exceeds the requirement.`;
  } else if (userRank === requiredRank - 1) {
    educationScore = 0.4;
    educationNote = `You are one level below the requested ${job.min_education.replace('_', ' ')} qualification.`;
  } else {
    educationScore = 0.1;
    educationNote = `Your education (${userLevel.replace('_', ' ')}) is below the ${job.min_education.replace('_', ' ')} requirement.`;
  }

  // Experience --------------------------------------------------------------
  const userMonths = totalExperienceMonths(snapshot.experience);
  const requiredMonths = Number(job.min_experience_months) || 0;
  let experienceScore = 1;
  let experienceNote;
  if (requiredMonths === 0) {
    experienceNote = 'No prior professional experience required.';
  } else if (userMonths >= requiredMonths) {
    experienceScore = 1;
    experienceNote = `${userMonths} months of recorded experience meets the ${requiredMonths}-month requirement.`;
  } else {
    experienceScore = Math.max(0.15, Math.min(1, userMonths / requiredMonths));
    experienceNote = `${userMonths} months of recorded experience against a ${requiredMonths}-month requirement.`;
  }

  // Career goal relevance ---------------------------------------------------
  const goalRole = snapshot.primaryGoal ? snapshot.primaryGoal.target_role_key : null;
  let goalScore = 0.5;
  let goalNote = 'No target role set, so career relevance was weighted neutrally.';
  if (goalRole && job.target_role_key) {
    if (goalRole === job.target_role_key) {
      goalScore = 1;
      goalNote = 'This job targets the same role as your career goal.';
    } else {
      const goalSkills = options.goalSkillNames || [];
      const overlap = required.filter((r) => goalSkills.some((g) => skillMatches(g, r.skill_name))).length;
      goalScore = required.length ? Math.min(0.8, 0.3 + (overlap / required.length) * 0.5) : 0.3;
      goalNote = `The role is adjacent to your goal, sharing ${overlap} skill requirement${overlap === 1 ? '' : 's'}.`;
    }
  } else if (goalRole && !job.target_role_key) {
    goalScore = 0.5;
    goalNote = 'The listing does not declare a target role, so relevance was weighted neutrally.';
  }

  // Work preferences --------------------------------------------------------
  const location = locationMatches(job, snapshot.profile);
  const arrangement = workTypeScore(job, snapshot.profile);
  const preferenceScore = (location.score + arrangement.score) / 2;
  const preferenceNote = `${location.note} ${arrangement.note}`;

  const breakdown = {
    requiredSkills: { weight: weights.requiredSkills, ratio: requiredRatio, points: requiredRatio * weights.requiredSkills },
    preferredSkills: { weight: weights.preferredSkills, ratio: preferredRatio, points: preferredRatio * weights.preferredSkills },
    education: { weight: weights.education, ratio: educationScore, points: educationScore * weights.education },
    experience: { weight: weights.experience, ratio: experienceScore, points: experienceScore * weights.experience },
    goalRelevance: { weight: weights.goalRelevance, ratio: goalScore, points: goalScore * weights.goalRelevance },
    preferences: { weight: weights.preferences, ratio: preferenceScore, points: preferenceScore * weights.preferences }
  };

  const totalWeight = Object.values(weights).reduce((a, b) => a + b, 0);
  const matchScore = Math.round(
    (Object.values(breakdown).reduce((sum, b) => sum + b.points, 0) / totalWeight) * 100
  );

  // Mandatory / eligibility -------------------------------------------------
  const mandatoryRequirements = required.filter((r) => r.is_mandatory).map((r) => r.skill_name);
  const mandatoryMissing = requiredResults.filter((r) => !r.matched && r.requirement.is_mandatory).map((r) => r.skill);
  const educationFails = requiredRank > 0 && userRank >= 0 && userRank < requiredRank - 1;
  const educationUnknown = requiredRank > 0 && userRank < 0;

  let eligibility = 'eligible';
  let eligibilityLabel = 'Meets mandatory requirements';
  if (mandatoryMissing.length || educationFails) {
    eligibility = 'not_eligible';
    eligibilityLabel = 'Missing mandatory requirements';
  } else if (belowLevel.length || missingRequired.length || educationUnknown || (requiredMonths > 0 && userMonths < requiredMonths)) {
    eligibility = 'partial';
    eligibilityLabel = 'Partially meets requirements';
  }

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const deadline = job.deadline ? new Date(`${job.deadline}T00:00:00Z`) : null;
  const expired = Boolean(deadline && deadline < today) || job.status === 'expired' || job.status === 'closed';

  let readiness = 'Not ready yet';
  if (expired) readiness = 'Closed — deadline has passed';
  else if (eligibility === 'eligible' && matchScore >= 65) readiness = 'Ready to apply';
  else if (eligibility !== 'not_eligible' && matchScore >= 50) readiness = 'Almost ready';

  // Explanation -------------------------------------------------------------
  const requiredMatched = required.length - missingRequired.length;
  const sentences = [];
  sentences.push(`Your profile matches ${requiredMatched} of ${required.length} required skill${required.length === 1 ? '' : 's'}.`);
  if (matchedSkills.length) sentences.push(`Supported skills: ${matchedSkills.join(', ')}.`);
  if (missingRequired.length) sentences.push(`Missing required skills: ${missingRequired.map((r) => r.skill).join(', ')}.`);
  if (belowLevel.length) sentences.push(`Below the expected level: ${belowLevel.map((r) => `${r.skill} (${r.proficiency} vs ${r.requiredLevel})`).join(', ')}.`);
  if (missingPreferred.length) sentences.push(`Preferred but not listed: ${missingPreferred.map((r) => r.skill).join(', ')}.`);
  sentences.push(educationNote);
  sentences.push(experienceNote);
  sentences.push(goalNote);
  sentences.push(preferenceNote);

  let suggestion = null;
  if (missingRequired.length) {
    const first = missingRequired[0].skill;
    suggestion = `Build a project that applies ${first}${missingRequired[1] ? ` and ${missingRequired[1].skill}` : ''}, publish it on GitHub, and attach it as evidence for those skills.`;
  } else if (belowLevel.length) {
    suggestion = `Deepen ${belowLevel.map((r) => r.skill).join(' and ')} with a more demanding project so the evidenced level matches the requirement.`;
  } else if (educationUnknown) {
    suggestion = 'Add your education details so the education requirement can be verified.';
  } else if (!expired) {
    suggestion = 'Your profile covers the listed requirements — tailor your portfolio PDF for this role before applying.';
  }

  return {
    jobId: job.id,
    matchScore,
    eligibility,
    eligibilityLabel,
    readiness,
    expired,
    weights,
    breakdown,
    matchedSkills,
    missingSkills: [...new Set([...missingRequired.map((r) => r.skill), ...missingPreferred.map((r) => r.skill)])],
    missingRequired,
    belowLevel,
    mandatoryRequirements,
    mandatoryMissing,
    education: { userLevel, requiredLevel: job.min_education, score: Math.round(educationScore * 100), note: educationNote },
    experience: { userMonths, requiredMonths, score: Math.round(experienceScore * 100), note: experienceNote },
    goalRelevance: { score: Math.round(goalScore * 100), note: goalNote },
    preferences: { score: Math.round(preferenceScore * 100), note: preferenceNote },
    explanation: sentences.join(' '),
    suggestion
  };
}

module.exports = { evaluateJob, DEFAULT_WEIGHTS, totalExperienceMonths, EDUCATION_RANK };
