'use strict';

const { evidenceStrength, levelRank, levelPoints, skillMatches } = require('./skills');

/**
 * Portfolio analysis engine.
 *
 * Every score is rule-based and explainable. Weights are documented in
 * COMPLETENESS_WEIGHTS and returned with each analysis so the UI can show
 * exactly how a number was produced.
 */
const COMPLETENESS_WEIGHTS = {
  profile: 15,
  education: 10,
  skills: 15,
  evidence: 20,
  projects: 15,
  certificates: 8,
  experience: 7,
  achievements: 5,
  links: 5
};

const OVERALL_WEIGHTS = {
  completeness: 0.35,
  evidence: 0.25,
  skillStrength: 0.15,
  goalMatch: 0.25
};

function clamp(value, min = 0, max = 100) {
  return Math.max(min, Math.min(max, value));
}

function section(key, label, max, earned, missing, tips) {
  const points = clamp(Math.round(earned * 10) / 10, 0, max);
  return {
    key,
    label,
    max,
    earned: points,
    percent: max ? Math.round((points / max) * 100) : 0,
    complete: points >= max - 0.01,
    missing,
    tips
  };
}

function evaluateCompleteness(snapshot) {
  const { profile, education, skills, projects, certificates, experience, achievements, links } = snapshot;
  const sections = [];

  // --- Profile -------------------------------------------------------------
  const profileFields = [
    [profile && profile.professional_headline, 3, 'a professional headline'],
    [profile && profile.about_me, 3, 'an About Me section'],
    [profile && profile.career_summary, 2, 'a career summary'],
    [profile && profile.country, 2, 'your country'],
    [profile && profile.profile_photo, 2, 'a profile photo'],
    [profile && profile.preferred_job_role, 2, 'your preferred job role'],
    [profile && profile.phone, 1, 'a contact phone number (optional)']
  ];
  let profileEarned = 0;
  const profileMissing = [];
  for (const [value, weight, label] of profileFields) {
    if (value) profileEarned += weight;
    else profileMissing.push(`Add ${label}.`);
  }
  sections.push(section('profile', 'Personal profile', COMPLETENESS_WEIGHTS.profile,
    profileEarned, profileMissing, profileMissing));

  // --- Education -----------------------------------------------------------
  let eduEarned = 0;
  const eduMissing = [];
  if (education.length) {
    eduEarned += 6;
    if (education.some((e) => e.gpa != null)) eduEarned += 2; else eduMissing.push('Add your GPA, CGPA or percentage.');
    if (education.some((e) => e.field_of_study)) eduEarned += 1; else eduMissing.push('Add your field of study.');
    if (education.some((e) => e.academic_description || e.document_path)) eduEarned += 1;
    else eduMissing.push('Describe coursework or upload a transcript.');
  } else {
    eduMissing.push('Add at least one education record.');
  }
  sections.push(section('education', 'Education', COMPLETENESS_WEIGHTS.education, eduEarned, eduMissing, eduMissing));

  // --- Skills --------------------------------------------------------------
  let skillEarned = 0;
  const skillMissing = [];
  if (skills.length) {
    skillEarned += 5;
    if (skills.length >= 3) skillEarned += 4; else skillMissing.push('List at least three skills.');
    if (skills.length >= 6) skillEarned += 3;
    const described = skills.filter((s) => s.description).length;
    if (described >= Math.ceil(skills.length / 2)) skillEarned += 3;
    else skillMissing.push('Add a short note explaining how you have used each skill.');
  } else {
    skillMissing.push('Add your first skill.');
  }
  sections.push(section('skills', 'Skills', COMPLETENESS_WEIGHTS.skills, skillEarned, skillMissing, skillMissing));

  // --- Evidence ------------------------------------------------------------
  let evidenceEarned = 0;
  const evidenceMissing = [];
  const withEvidence = skills.filter((s) => (s.evidence || []).length > 0).length;
  if (skills.length) {
    evidenceEarned += (withEvidence / skills.length) * 10;
    if (withEvidence < skills.length) {
      evidenceMissing.push(`${skills.length - withEvidence} skill${skills.length - withEvidence === 1 ? '' : 's'} still need supporting evidence.`);
    }
  } else {
    evidenceMissing.push('Add skills before evidence can be mapped.');
  }
  const evidenceCount = snapshot.evidence.length;
  if (evidenceCount >= 3) evidenceEarned += 4; else evidenceMissing.push('Add at least three evidence items to your library.');
  if (skills.some((s) => (s.evidence || []).some((i) => i.evidence_type === 'project'))) evidenceEarned += 3;
  else evidenceMissing.push('Connect a project to at least one skill.');
  if (snapshot.evidence.some((e) => e.evidence_type === 'document' || e.file_path)) evidenceEarned += 3;
  else evidenceMissing.push('Upload a document (certificate or transcript) as verifiable evidence.');
  sections.push(section('evidence', 'Evidence coverage', COMPLETENESS_WEIGHTS.evidence,
    Math.min(evidenceEarned, COMPLETENESS_WEIGHTS.evidence), evidenceMissing, evidenceMissing));

  // --- Projects ------------------------------------------------------------
  let projectEarned = 0;
  const projectMissing = [];
  if (projects.length) {
    projectEarned += 7;
    if (projects.length >= 2) projectEarned += 4; else projectMissing.push('Add a second project.');
    if (projects.some((p) => p.github_url || p.live_demo_url || p.project_url)) projectEarned += 4;
    else projectMissing.push('Add a GitHub or live demo link to a project.');
  } else {
    projectMissing.push('Add at least one project.');
  }
  sections.push(section('projects', 'Projects', COMPLETENESS_WEIGHTS.projects, projectEarned, projectMissing, projectMissing));

  // --- Certificates --------------------------------------------------------
  let certEarned = 0;
  const certMissing = [];
  if (certificates.length) {
    certEarned += 5;
    if (certificates.length >= 2) certEarned += 3; else certMissing.push('Add a second relevant certificate (optional).');
  } else {
    certMissing.push('Add a certificate if you have completed relevant training.');
  }
  sections.push(section('certificates', 'Certificates', COMPLETENESS_WEIGHTS.certificates, certEarned, certMissing, certMissing));

  // --- Experience ----------------------------------------------------------
  const expMissing = experience.length ? [] : ['Add an internship, freelance or volunteer role, or mark this section as not applicable.'];
  sections.push(section('experience', 'Work experience', COMPLETENESS_WEIGHTS.experience,
    experience.length ? 7 : 0, expMissing, expMissing));

  // --- Achievements --------------------------------------------------------
  const achMissing = achievements.length ? [] : ['Record an award, competition, publication or leadership activity.'];
  sections.push(section('achievements', 'Achievements', COMPLETENESS_WEIGHTS.achievements,
    achievements.length ? 5 : 0, achMissing, achMissing));

  // --- Professional links --------------------------------------------------
  let linkEarned = 0;
  const linkMissing = [];
  if (links.length) {
    linkEarned += 2;
    if (links.length >= 2) linkEarned += 2; else linkMissing.push('Connect a second professional profile.');
    if (links.some((l) => l.platform === 'github')) linkEarned += 1;
    else linkMissing.push('Connect a GitHub profile to strengthen technical evidence.');
  } else {
    linkMissing.push('Connect LinkedIn or GitHub.');
  }
  sections.push(section('links', 'Professional links', COMPLETENESS_WEIGHTS.links, linkEarned, linkMissing, linkMissing));

  const earned = sections.reduce((sum, s) => sum + s.earned, 0);
  const max = sections.reduce((sum, s) => sum + s.max, 0);
  return {
    score: clamp(Math.round((earned / max) * 100)),
    earned: Math.round(earned),
    max,
    weights: COMPLETENESS_WEIGHTS,
    sections
  };
}

function analyseEvidence(snapshot) {
  const rows = snapshot.skills.map((skill) => {
    const strength = evidenceStrength(skill.evidence || []);
    return {
      skillId: skill.id,
      skillName: skill.skill_name,
      category: skill.skill_category,
      proficiency: skill.proficiency_level,
      months: skill.experience_months,
      strength: strength.level,
      label: strength.label,
      score: strength.score,
      explanation: strength.explanation,
      items: strength.items.map((i) => ({
        type: i.evidence_type,
        title: i.title,
        url: i.external_url || null,
        source: i.source
      }))
    };
  });

  const covered = rows.filter((r) => r.strength > 0).length;
  const average = rows.length ? rows.reduce((s, r) => s + r.score, 0) / rows.length : 0;
  return {
    score: clamp(Math.round(average)),
    coveragePercent: rows.length ? Math.round((covered / rows.length) * 100) : 0,
    totalSkills: rows.length,
    coveredSkills: covered,
    skills: rows,
    claimedWithoutEvidence: rows.filter((r) => r.strength === 0).map((r) => r.skillName),
    strongSkills: rows.filter((r) => r.strength === 3).map((r) => r.skillName),
    weakSkills: rows.filter((r) => r.strength > 0 && r.strength < 2).map((r) => r.skillName)
  };
}

function analyseGoal(snapshot, role) {
  if (!role) {
    return {
      configured: false,
      roleKey: null,
      roleName: null,
      score: 0,
      covered: [],
      partial: [],
      missing: [],
      note: 'Set a target role in your career goals to unlock goal compatibility scoring.'
    };
  }

  const totalWeight = role.skills.reduce((sum, s) => sum + (s.importance || 1), 0);
  let earned = 0;
  const covered = [];
  const partial = [];
  const missing = [];

  for (const requirement of role.skills) {
    const weight = requirement.importance || 1;
    const userSkill = snapshot.skills.find((s) => skillMatches(s.skill_name, requirement.skill_name));
    if (!userSkill) {
      missing.push({
        skill: requirement.skill_name,
        requiredLevel: requirement.min_proficiency,
        importance: requirement.importance,
        requirementType: requirement.requirement_type,
        resourceUrl: requirement.resource_url,
        reason: 'Not listed in your skills.'
      });
      continue;
    }
    const meetsLevel = levelRank(userSkill.proficiency_level) >= levelRank(requirement.min_proficiency);
    const strength = (userSkill.evidence || []).length > 0;
    const points = (meetsLevel ? 0.55 : 0.3) + (strength ? 0.3 : 0) + 0.15;
    earned += weight * Math.min(points, 1);

    const entry = {
      skill: requirement.skill_name,
      userSkill: userSkill.skill_name,
      proficiency: userSkill.proficiency_level,
      requiredLevel: requirement.min_proficiency,
      importance: requirement.importance,
      evidenceLevel: evidenceStrength(userSkill.evidence || []).level,
      meetsLevel,
      hasEvidence: strength,
      resourceUrl: requirement.resource_url
    };
    if (meetsLevel && strength) covered.push(entry);
    else partial.push(entry);
  }

  return {
    configured: true,
    roleKey: role.role_key,
    roleName: role.role_name,
    score: totalWeight ? clamp(Math.round((earned / totalWeight) * 100)) : 0,
    covered,
    partial,
    missing,
    totalRequirements: role.skills.length
  };
}

function buildRecommendations(completeness, evidence, goal) {
  const recommendations = [];

  for (const sectionRow of completeness.sections) {
    if (sectionRow.percent >= 70) continue;
    recommendations.push({
      id: `section-${sectionRow.key}`,
      category: 'complete_section',
      title: `Strengthen your ${sectionRow.label.toLowerCase()}`,
      detail: sectionRow.missing[0] || `Your ${sectionRow.label.toLowerCase()} section is ${sectionRow.percent}% complete.`,
      impact: 'high',
      points: Math.round(sectionRow.max - sectionRow.earned)
    });
  }

  for (const skill of evidence.claimedWithoutEvidence.slice(0, 4)) {
    recommendations.push({
      id: `evidence-${skill}`,
      category: 'add_evidence',
      title: `Add evidence for ${skill}`,
      detail: 'This skill is claimed but nothing in your projects, certificates or experience supports it yet.',
      impact: 'high',
      points: 0
    });
  }

  for (const item of goal.missing.slice(0, 4)) {
    recommendations.push({
      id: `skill-${item.skill}`,
      category: 'learn_skill',
      title: `Learn ${item.skill}`,
      detail: `${goal.roleName} roles require ${item.skill} at ${item.requiredLevel} level.`,
      impact: item.importance >= 3 ? 'high' : 'medium',
      points: 0
    });
  }

  const order = { high: 0, medium: 1, low: 2 };
  recommendations.sort((a, b) => order[a.impact] - order[b.impact] || b.points - a.points);
  return recommendations.slice(0, 8);
}

/**
 * Full portfolio analysis.
 * @param {object} snapshot result of gatherProfile()
 * @param {object|null} role career role definition (career_roles + skills)
 */
function analysePortfolio(snapshot, role) {
  const completeness = evaluateCompleteness(snapshot);
  const evidence = analyseEvidence(snapshot);
  const goal = analyseGoal(snapshot, role);

  const skillStrength = snapshot.skills.length
    ? clamp(Math.round(snapshot.skills.reduce((sum, s) => {
      const evidenceLevel = evidenceStrength(s.evidence || []).level;
      return sum + levelPoints(s.proficiency_level) * (0.6 + 0.4 * (evidenceLevel / 3));
    }, 0) / snapshot.skills.length))
    : 0;

  const overall = clamp(Math.round(
    completeness.score * OVERALL_WEIGHTS.completeness +
    evidence.score * OVERALL_WEIGHTS.evidence +
    skillStrength * OVERALL_WEIGHTS.skillStrength +
    goal.score * OVERALL_WEIGHTS.goalMatch
  ));

  const recommendations = buildRecommendations(completeness, evidence, goal);

  return {
    overall,
    scores: {
      completeness: completeness.score,
      evidence: evidence.score,
      skillReadiness: skillStrength,
      goalMatch: goal.score,
      projectStrength: completeness.sections.find((s) => s.key === 'projects').percent
    },
    overallWeights: OVERALL_WEIGHTS,
    completeness,
    evidence,
    goal,
    recommendations,
    summary: buildSummary(overall, completeness, evidence, goal)
  };
}

function buildSummary(overall, completeness, evidence, goal) {
  const band = overall >= 80 ? 'strong' : overall >= 60 ? 'developing' : overall >= 35 ? 'early' : 'just starting';
  const parts = [
    `Your portfolio scores ${overall}/100 — ${band}.`,
    `${completeness.earned} of ${completeness.max} completeness points are earned.`,
    `${evidence.coveragePercent}% of your skills have supporting evidence.`
  ];
  if (goal.configured) parts.push(`${goal.roleName} compatibility is ${goal.score}%.`);
  else parts.push('Choose a target role to measure career compatibility.');
  return parts.join(' ');
}

module.exports = {
  analysePortfolio,
  evaluateCompleteness,
  analyseEvidence,
  analyseGoal,
  COMPLETENESS_WEIGHTS,
  OVERALL_WEIGHTS
};
