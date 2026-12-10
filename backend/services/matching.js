'use strict';

const { query, one } = require('../config/db');
const { gatherProfile, loadCareerRole, highestEducationLevel } = require('./profileData');
const { evaluateJob } = require('../algorithms/jobMatch');
const { evaluateScholarship } = require('../algorithms/scholarship');

async function goalSkillNames(snapshot) {
  if (!snapshot.primaryGoal || !snapshot.primaryGoal.target_role_key) return [];
  const role = await loadCareerRole(snapshot.primaryGoal.target_role_key);
  return role ? role.skills.map((s) => s.skill_name) : [];
}

async function requirementsForJobs(jobIds) {
  if (!jobIds.length) return new Map();
  const rows = await query(
    `SELECT * FROM job_required_skills WHERE job_id IN (${jobIds.map(() => '?').join(',')})`,
    jobIds
  );
  const map = new Map();
  for (const row of rows) {
    const bucket = map.get(row.job_id) || [];
    bucket.push(row);
    map.set(row.job_id, bucket);
  }
  return map;
}

function jobCard(job, match) {
  return {
    id: job.id,
    title: job.title,
    company: job.company_name,
    description: job.description,
    location: job.location,
    workType: job.work_type,
    employmentType: job.employment_type,
    experienceLevel: job.experience_level,
    salaryMin: job.salary_min,
    salaryMax: job.salary_max,
    salaryCurrency: job.salary_currency,
    educationRequirements: job.education_requirements,
    experienceRequirements: job.experience_requirements,
    minEducation: job.min_education,
    applicationUrl: job.application_url,
    sourceName: job.source_name,
    sourceUrl: job.source_url,
    datePosted: job.date_posted,
    deadline: job.deadline,
    verificationStatus: job.verification_status,
    lastVerifiedAt: job.last_verified_at,
    status: job.status,
    isDemo: Boolean(job.is_demo),
    targetRoleKey: job.target_role_key,
    match
  };
}

function scholarshipCard(scholarship, match) {
  return {
    id: scholarship.id,
    name: scholarship.scholarship_name,
    provider: scholarship.provider,
    type: scholarship.scholarship_type,
    description: scholarship.description,
    country: scholarship.country,
    institution: scholarship.institution,
    degreeLevel: scholarship.degree_level,
    eligibleNationalities: scholarship.eligible_nationalities,
    eligibleFields: scholarship.eligible_fields,
    minGpa: scholarship.min_gpa,
    gpaScale: scholarship.gpa_scale,
    financialNeedRequired: Boolean(scholarship.financial_need_required),
    fundingType: scholarship.funding_type,
    fundingAmount: scholarship.funding_amount,
    fundingCurrency: scholarship.funding_currency,
    fundingCoverage: scholarship.funding_coverage,
    requiredDocuments: scholarship.required_documents,
    openingDate: scholarship.opening_date,
    deadline: scholarship.deadline,
    officialUrl: scholarship.official_url,
    sourceUrl: scholarship.source_url,
    verificationStatus: scholarship.verification_status,
    lastVerifiedAt: scholarship.last_verified_at,
    status: scholarship.status,
    isDemo: Boolean(scholarship.is_demo),
    match
  };
}

async function persistJobMatch(userId, jobId, match) {
  await query(
    `INSERT INTO job_matches (user_id, job_id, match_score, eligibility_status, matched_skills, missing_skills, matching_explanation)
     VALUES (?,?,?,?,?,?,?)
     ON DUPLICATE KEY UPDATE match_score = VALUES(match_score), eligibility_status = VALUES(eligibility_status),
       matched_skills = VALUES(matched_skills), missing_skills = VALUES(missing_skills),
       matching_explanation = VALUES(matching_explanation), created_at = NOW()`,
    [userId, jobId, match.matchScore,
      match.eligibility === 'not_eligible' ? 'not_eligible' : match.eligibility === 'eligible' ? 'eligible' : 'partial',
      JSON.stringify(match.matchedSkills), JSON.stringify(match.missingSkills), match.explanation]
  );
}

async function persistScholarshipMatch(userId, scholarshipId, match) {
  await query(
    `INSERT INTO scholarship_matches (user_id, scholarship_id, match_score, eligibility_status, matched_criteria, missing_criteria, matching_explanation)
     VALUES (?,?,?,?,?,?,?)
     ON DUPLICATE KEY UPDATE match_score = VALUES(match_score), eligibility_status = VALUES(eligibility_status),
       matched_criteria = VALUES(matched_criteria), missing_criteria = VALUES(missing_criteria),
       matching_explanation = VALUES(matching_explanation), created_at = NOW()`,
    [userId, scholarshipId, match.matchScore, match.status,
      JSON.stringify(match.matchedCriteria), JSON.stringify(match.missingCriteria), match.explanation]
  );
}

/** Evaluate every job for a user and persist the scores. */
async function recommendJobs(userId, { snapshot, roleSkillNames, includeClosed = false } = {}) {
  const profileSnapshot = snapshot || await gatherProfile(userId);
  const skills = roleSkillNames || await goalSkillNames(profileSnapshot);
  const jobs = await query(
    `SELECT * FROM jobs ${includeClosed ? '' : "WHERE status = 'open'"} ORDER BY COALESCE(deadline, '9999-12-31') ASC, id DESC`
  );
  const requirements = await requirementsForJobs(jobs.map((j) => j.id));

  const results = [];
  for (const job of jobs) {
    const match = evaluateJob(profileSnapshot, job, requirements.get(job.id) || [], { goalSkillNames: skills });
    if (!includeClosed && match.expired) continue;
    await persistJobMatch(userId, job.id, match);
    results.push(jobCard(job, match));
  }

  const statusOrder = { eligible: 0, partial: 1, not_eligible: 2 };
  results.sort((a, b) => statusOrder[a.match.eligibility] - statusOrder[b.match.eligibility] || b.match.matchScore - a.match.matchScore);
  return results;
}

async function recommendScholarships(userId, { snapshot } = {}) {
  const profileSnapshot = snapshot || await gatherProfile(userId);
  const scholarships = await query("SELECT * FROM scholarships WHERE status IN ('open','upcoming') ORDER BY COALESCE(deadline, '9999-12-31') ASC, id DESC");
  const results = [];
  for (const scholarship of scholarships) {
    const match = evaluateScholarship(profileSnapshot, scholarship);
    await persistScholarshipMatch(userId, scholarship.id, match);
    results.push(scholarshipCard(scholarship, match));
  }
  const order = {
    eligible: 0, likely_eligible: 1, upcoming: 2, more_info_required: 3, not_eligible: 4, deadline_passed: 5
  };
  results.sort((a, b) => order[a.match.status] - order[b.match.status] || b.match.matchScore - a.match.matchScore);
  return results;
}

async function evaluateSingleJob(userId, jobId) {
  const snapshot = await gatherProfile(userId);
  const job = await one('SELECT * FROM jobs WHERE id = ?', [jobId]);
  if (!job) return null;
  const requirements = await query('SELECT * FROM job_required_skills WHERE job_id = ?', [jobId]);
  const skills = await goalSkillNames(snapshot);
  const match = evaluateJob(snapshot, job, requirements, { goalSkillNames: skills });
  await persistJobMatch(userId, job.id, match);
  return { job, requirements, match };
}

async function evaluateSingleScholarship(userId, scholarshipId) {
  const snapshot = await gatherProfile(userId);
  const scholarship = await one('SELECT * FROM scholarships WHERE id = ?', [scholarshipId]);
  if (!scholarship) return null;
  const match = evaluateScholarship(snapshot, scholarship);
  await persistScholarshipMatch(userId, scholarship.id, match);
  return { scholarship, match, snapshot };
}

module.exports = {
  recommendJobs,
  recommendScholarships,
  evaluateSingleJob,
  evaluateSingleScholarship,
  jobCard,
  scholarshipCard,
  goalSkillNames,
  requirementsForJobs,
  persistJobMatch,
  persistScholarshipMatch,
  highestEducationLevel
};
