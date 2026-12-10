'use strict';

const { query } = require('../config/db');
const { textMentionsSkill, skillKey } = require('../algorithms/skills');

/**
 * Load a complete profile snapshot in one place so every algorithm works on
 * the same, real database state. Also derives an evidence index per skill:
 * explicit mappings from `skill_evidence` plus sources found in projects,
 * certificates, experience and achievements.
 */
async function gatherProfile(userId) {
  const [user, profileRows, goals, education, skills, projects, certificates, experience,
    achievements, links, evidence, portfolio] = await Promise.all([
    query('SELECT id, full_name, email, user_type, role, date_of_birth, created_at FROM users WHERE id = ?', [userId]),
    query('SELECT * FROM user_profiles WHERE user_id = ?', [userId]),
    query('SELECT * FROM career_goals WHERE user_id = ? ORDER BY priority ASC, id ASC', [userId]),
    query('SELECT * FROM education WHERE user_id = ? ORDER BY start_date DESC, id DESC', [userId]),
    query('SELECT * FROM skills WHERE user_id = ? ORDER BY skill_name ASC', [userId]),
    query('SELECT * FROM projects WHERE user_id = ? ORDER BY end_date DESC, id DESC', [userId]),
    query('SELECT * FROM certificates WHERE user_id = ? ORDER BY issue_date DESC, id DESC', [userId]),
    query('SELECT * FROM work_experience WHERE user_id = ? ORDER BY start_date DESC, id DESC', [userId]),
    query('SELECT * FROM achievements WHERE user_id = ? ORDER BY achievement_date DESC, id DESC', [userId]),
    query('SELECT * FROM professional_links WHERE user_id = ?', [userId]),
    query('SELECT * FROM evidence WHERE user_id = ? ORDER BY created_at DESC', [userId]),
    query('SELECT * FROM portfolios WHERE user_id = ?', [userId])
  ]);

  const mappings = await query(
    `SELECT se.skill_id, se.relevance_type, e.*
       FROM skill_evidence se
       JOIN evidence e ON e.id = se.evidence_id
      WHERE e.user_id = ?`,
    [userId]
  );

  const explicitBySkill = new Map();
  for (const row of mappings) {
    const bucket = explicitBySkill.get(row.skill_id) || [];
    bucket.push({
      id: row.id,
      evidence_type: row.evidence_type,
      title: row.title,
      external_url: row.external_url,
      file_path: row.file_path,
      verification_status: row.verification_status,
      relevance_type: row.relevance_type,
      source: 'mapped'
    });
    explicitBySkill.set(row.skill_id, bucket);
  }

  const skillsWithEvidence = skills.map((skill) => {
    const items = [];
    const seen = new Set();
    const push = (item) => {
      const key = `${item.evidence_type}:${String(item.title).toLowerCase()}`;
      if (seen.has(key)) return;
      seen.add(key);
      items.push(item);
    };

    for (const item of explicitBySkill.get(skill.id) || []) push(item);

    for (const project of projects) {
      const haystack = [project.project_name, project.description, project.technologies, project.project_category, project.project_role].join(' ');
      if (textMentionsSkill(haystack, skill.skill_name)) {
        push({
          id: project.id,
          evidence_type: 'project',
          title: project.project_name,
          external_url: project.github_url || project.live_demo_url || project.project_url,
          verification_status: 'self_reported',
          source: 'project_technology'
        });
      }
    }
    for (const cert of certificates) {
      const haystack = [cert.certificate_name, cert.issuing_organization].join(' ');
      if (textMentionsSkill(haystack, skill.skill_name)) {
        push({
          id: cert.id,
          evidence_type: 'certificate',
          title: cert.certificate_name,
          external_url: cert.credential_url,
          file_path: cert.file_path,
          verification_status: 'self_reported',
          source: 'certificate_title'
        });
      }
    }
    for (const exp of experience) {
      const haystack = [exp.job_title, exp.organization, exp.responsibilities, exp.achievements, exp.skills_used].join(' ');
      if (textMentionsSkill(haystack, skill.skill_name)) {
        push({
          id: exp.id,
          evidence_type: 'experience',
          title: `${exp.job_title} at ${exp.organization}`,
          external_url: null,
          verification_status: 'self_reported',
          source: 'work_experience'
        });
      }
    }
    for (const achievement of achievements) {
      const haystack = [achievement.achievement_title, achievement.description].join(' ');
      if (textMentionsSkill(haystack, skill.skill_name)) {
        push({
          id: achievement.id,
          evidence_type: 'achievement',
          title: achievement.achievement_title,
          external_url: achievement.evidence_url,
          verification_status: 'self_reported',
          source: 'achievement_text'
        });
      }
    }
    for (const link of links) {
      if (skillKey(link.platform) === skillKey(skill.skill_name)) {
        push({
          id: link.id,
          evidence_type: 'external_link',
          title: `${link.platform} profile`,
          external_url: link.profile_url,
          verification_status: link.verification_status,
          source: 'professional_link'
        });
      }
    }

    return { ...skill, evidence: items };
  });

  const primaryGoal = goals.find((g) => g.target_role_key) || null;

  return {
    user: user[0] || null,
    profile: profileRows[0] || null,
    goals,
    primaryGoal,
    education,
    skills: skillsWithEvidence,
    projects,
    certificates,
    experience,
    achievements,
    links,
    evidence,
    portfolio: portfolio[0] || null
  };
}

async function loadCareerRole(roleKey) {
  if (!roleKey) return null;
  const roles = await query('SELECT * FROM career_roles WHERE role_key = ?', [roleKey]);
  if (!roles.length) return null;
  const skills = await query(
    'SELECT * FROM career_role_skills WHERE role_key = ? ORDER BY importance DESC, skill_name ASC',
    [roleKey]
  );
  return { ...roles[0], skills };
}

async function listCareerRoles() {
  const roles = await query('SELECT * FROM career_roles ORDER BY category ASC, role_name ASC');
  const skills = await query('SELECT * FROM career_role_skills ORDER BY importance DESC');
  return roles.map((role) => ({ ...role, skills: skills.filter((s) => s.role_key === role.role_key) }));
}

/** Highest completed/ongoing education level, used by scholarship checks. */
function highestEducationLevel(education) {
  const order = ['high_school', 'diploma', 'undergraduate', 'masters', 'phd'];
  let best = null;
  for (const record of education) {
    if (!order.includes(record.degree_level)) continue;
    if (!best || order.indexOf(record.degree_level) > order.indexOf(best)) best = record.degree_level;
  }
  return best;
}

function ageFromDob(dob) {
  if (!dob) return null;
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return null;
  const now = new Date();
  let age = now.getUTCFullYear() - birth.getUTCFullYear();
  const m = now.getUTCMonth() - birth.getUTCMonth();
  if (m < 0 || (m === 0 && now.getUTCDate() < birth.getUTCDate())) age -= 1;
  return age;
}

module.exports = { gatherProfile, loadCareerRole, listCareerRoles, highestEducationLevel, ageFromDob };
