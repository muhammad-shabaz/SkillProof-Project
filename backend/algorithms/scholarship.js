'use strict';

const { highestEducationLevel, ageFromDob } = require('../services/profileData');

/**
 * Scholarship eligibility engine.
 *
 * Hard criteria produce explicit met / failed / unknown verdicts. The engine
 * never reports "eligible" when a mandatory criterion is unmet or cannot be
 * verified from the profile.
 */
const CRITERIA_WEIGHTS = {
  nationality: 20,
  degreeLevel: 15,
  fieldOfStudy: 10,
  gpa: 20,
  age: 5,
  financialNeed: 10,
  documents: 10,
  deadline: 10
};

const DEGREE_LABELS = {
  high_school: 'High school',
  diploma: 'Diploma',
  undergraduate: "Bachelor's",
  masters: "Master's",
  phd: 'PhD',
  any: 'Any degree level'
};

function parseList(text) {
  return String(text || '')
    .split(/[,;|]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function listAllows(listText, value) {
  const list = parseList(listText);
  if (!list.length) return { allowed: true, any: true, list };
  if (list.some((item) => /^any$/i.test(item) || /^all$/i.test(item))) return { allowed: true, any: true, list };
  const needle = String(value || '').toLowerCase();
  const allowed = list.some((item) => needle && (item.toLowerCase().includes(needle) || needle.includes(item.toLowerCase())));
  return { allowed, any: false, list };
}

function normaliseGpa(gpa, scale) {
  if (gpa === null || gpa === undefined || gpa === '') return null;
  const value = Number(gpa);
  const base = Number(scale) || 4;
  if (!Number.isFinite(value) || !base) return null;
  return (value / base) * 4;
}

function check(required, status, detail, weight) {
  return { status, detail, required, weight };
}

function evaluateScholarship(snapshot, scholarship) {
  const { profile, education } = snapshot;
  const checks = {};

  // Nationality -------------------------------------------------------------
  const nationality = profile && profile.country;
  if (!nationality) {
    checks.nationality = check(true, 'unknown', 'Add your country to your profile to verify nationality eligibility.', CRITERIA_WEIGHTS.nationality);
  } else {
    const result = listAllows(scholarship.eligible_nationalities, nationality);
    const target = scholarship.eligible_nationalities || 'Not specified';
    checks.nationality = result.allowed
      ? check(true, 'met', `Open to ${result.any ? 'all nationalities' : target}.`, CRITERIA_WEIGHTS.nationality)
      : check(true, 'failed', `Restricted to ${target}; you are in ${nationality}.`, CRITERIA_WEIGHTS.nationality);
  }

  // Degree level ------------------------------------------------------------
  const userLevel = highestEducationLevel(education);
  if (scholarship.degree_level === 'any') {
    checks.degreeLevel = check(true, 'met', 'Open to any degree level.', CRITERIA_WEIGHTS.degreeLevel);
  } else if (!userLevel) {
    checks.degreeLevel = check(true, 'unknown', `Add an education record to verify the ${DEGREE_LABELS[scholarship.degree_level]} requirement.`, CRITERIA_WEIGHTS.degreeLevel);
  } else if (userLevel === scholarship.degree_level) {
    checks.degreeLevel = check(true, 'met', `Your ${DEGREE_LABELS[userLevel]} study matches the required level.`, CRITERIA_WEIGHTS.degreeLevel);
  } else {
    checks.degreeLevel = check(true, 'failed', `Requires ${DEGREE_LABELS[scholarship.degree_level]} study; your highest recorded level is ${DEGREE_LABELS[userLevel]}.`, CRITERIA_WEIGHTS.degreeLevel);
  }

  // Field of study ----------------------------------------------------------
  const fields = parseList(scholarship.eligible_fields);
  const userFields = education.map((e) => e.field_of_study).filter(Boolean);
  if (!fields.length || fields.some((f) => /^any$/i.test(f))) {
    checks.fieldOfStudy = check(false, 'met', 'Open to all fields of study.', CRITERIA_WEIGHTS.fieldOfStudy);
  } else if (!userFields.length) {
    checks.fieldOfStudy = check(true, 'unknown', 'Add your field of study to verify subject eligibility.', CRITERIA_WEIGHTS.fieldOfStudy);
  } else {
    const matched = fields.filter((f) => userFields.some((uf) => uf.toLowerCase().includes(f.toLowerCase()) || f.toLowerCase().includes(uf.toLowerCase())));
    checks.fieldOfStudy = matched.length
      ? check(true, 'met', `Your field (${userFields[0]}) is listed as eligible.`, CRITERIA_WEIGHTS.fieldOfStudy)
      : check(true, 'failed', `Eligible fields are ${fields.join(', ')}; your recorded field is ${userFields[0]}.`, CRITERIA_WEIGHTS.fieldOfStudy);
  }

  // GPA ---------------------------------------------------------------------
  if (scholarship.min_gpa == null) {
    checks.gpa = check(false, 'met', 'No minimum GPA is published.', CRITERIA_WEIGHTS.gpa);
  } else {
    const gpas = education
      .filter((e) => e.gpa != null)
      .map((e) => ({ raw: e.gpa, scale: e.grading_scale, normalised: normaliseGpa(e.gpa, e.grading_scale) }))
      .filter((g) => g.normalised != null);
    const requiredNormalised = normaliseGpa(scholarship.min_gpa, scholarship.gpa_scale || 4);
    if (!gpas.length) {
      checks.gpa = check(true, 'unknown', `A minimum GPA of ${scholarship.min_gpa}/${scholarship.gpa_scale || 4} is required; add your GPA to verify.`, CRITERIA_WEIGHTS.gpa);
    } else {
      const best = gpas.reduce((a, b) => (b.normalised > a.normalised ? b : a));
      checks.gpa = best.normalised >= requiredNormalised
        ? check(true, 'met', `Your recorded GPA (${best.raw}/${best.scale}) meets the ${scholarship.min_gpa}/${scholarship.gpa_scale || 4} minimum.`, CRITERIA_WEIGHTS.gpa)
        : check(true, 'failed', `Your recorded GPA (${best.raw}/${best.scale}) is below the ${scholarship.min_gpa}/${scholarship.gpa_scale || 4} minimum.`, CRITERIA_WEIGHTS.gpa);
    }
  }

  // Age ---------------------------------------------------------------------
  if (scholarship.min_age == null && scholarship.max_age == null) {
    checks.age = check(false, 'met', 'No age restriction is published.', CRITERIA_WEIGHTS.age);
  } else {
    const age = ageFromDob(snapshot.user && snapshot.user.date_of_birth);
    if (age == null) {
      checks.age = check(true, 'unknown', 'Add your date of birth in account settings to verify the age requirement.', CRITERIA_WEIGHTS.age);
    } else {
      const min = scholarship.min_age == null ? 0 : Number(scholarship.min_age);
      const max = scholarship.max_age == null ? 200 : Number(scholarship.max_age);
      checks.age = age >= min && age <= max
        ? check(true, 'met', `Your age (${age}) is within ${min}–${max}.`, CRITERIA_WEIGHTS.age)
        : check(true, 'failed', `Your age (${age}) is outside the required ${min}–${max} range.`, CRITERIA_WEIGHTS.age);
    }
  }

  // Financial need ----------------------------------------------------------
  if (!scholarship.financial_need_required) {
    checks.financialNeed = check(false, 'met', 'Financial need is not required.', CRITERIA_WEIGHTS.financialNeed);
  } else {
    const need = profile && profile.financial_need;
    if (!need || need === 'not_provided') {
      checks.financialNeed = check(true, 'unknown', 'This award requires demonstrated financial need — record your financial need status in your profile.', CRITERIA_WEIGHTS.financialNeed);
    } else if (need === 'high' || need === 'moderate') {
      checks.financialNeed = check(true, 'met', `Your recorded financial need (${need}) satisfies the requirement.`, CRITERIA_WEIGHTS.financialNeed);
    } else {
      checks.financialNeed = check(true, 'failed', 'This award is restricted to applicants with demonstrated financial need.', CRITERIA_WEIGHTS.financialNeed);
    }
  }

  // Documents (soft, application readiness) ---------------------------------
  const requiredDocs = parseList(scholarship.required_documents);
  const docEvidence = snapshot.evidence.filter((e) => e.evidence_type === 'document' || e.file_path);
  if (!requiredDocs.length) {
    checks.documents = check(false, 'met', 'No specific documents are published.', CRITERIA_WEIGHTS.documents);
  } else if (docEvidence.length >= Math.min(2, requiredDocs.length)) {
    checks.documents = check(false, 'met', `You have ${docEvidence.length} document${docEvidence.length === 1 ? '' : 's'} in your evidence library.`, CRITERIA_WEIGHTS.documents);
  } else {
    checks.documents = check(false, 'unknown', `Prepare: ${requiredDocs.join(', ')}.`, CRITERIA_WEIGHTS.documents);
  }

  // Deadline ----------------------------------------------------------------
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const deadline = scholarship.deadline ? new Date(`${scholarship.deadline}T00:00:00Z`) : null;
  const opening = scholarship.opening_date ? new Date(`${scholarship.opening_date}T00:00:00Z`) : null;
  if (!deadline) {
    checks.deadline = check(false, 'met', 'No deadline is published — confirm on the official page.', CRITERIA_WEIGHTS.deadline);
  } else if (deadline < today) {
    checks.deadline = check(true, 'failed', `The application deadline was ${scholarship.deadline}.`, CRITERIA_WEIGHTS.deadline);
  } else if (opening && opening > today) {
    checks.deadline = check(false, 'met', `Applications open on ${scholarship.opening_date}.`, CRITERIA_WEIGHTS.deadline);
  } else {
    checks.deadline = check(false, 'met', `Applications close on ${scholarship.deadline}.`, CRITERIA_WEIGHTS.deadline);
  }

  // Score -------------------------------------------------------------------
  const scoredChecks = Object.values(checks).filter((c) => c.status !== 'unknown');
  const totalWeight = scoredChecks.reduce((sum, c) => sum + c.weight, 0);
  const earned = scoredChecks.reduce((sum, c) => {
    if (c.status === 'met') return sum + c.weight;
    if (c.status === 'failed') return sum;
    return sum;
  }, 0);
  const score = totalWeight ? Math.round((earned / totalWeight) * 100) : 0;

  // Status ------------------------------------------------------------------
  const hardFailures = Object.entries(checks).filter(([key, c]) => c.required && c.status === 'failed');
  const unknowns = Object.entries(checks).filter(([key, c]) => c.required && c.status === 'unknown');
  const deadlineFailed = checks.deadline.status === 'failed';
  const upcoming = Boolean(opening && opening > today) && !deadlineFailed;

  let status;
  let statusLabel;
  if (deadlineFailed) {
    status = 'deadline_passed';
    statusLabel = 'Deadline passed';
  } else if (hardFailures.length) {
    status = 'not_eligible';
    statusLabel = 'Not eligible';
  } else if (unknowns.length) {
    status = 'more_info_required';
    statusLabel = 'More information required';
  } else if (upcoming) {
    status = 'upcoming';
    statusLabel = 'Upcoming opportunity';
  } else if (checks.documents.status === 'met') {
    status = 'eligible';
    statusLabel = 'Eligible';
  } else {
    status = 'likely_eligible';
    statusLabel = 'Likely eligible — documents outstanding';
  }

  const matchedCriteria = Object.entries(checks)
    .filter(([, c]) => c.status === 'met')
    .map(([key, c]) => ({ key, detail: c.detail }));
  const missingCriteria = Object.entries(checks)
    .filter(([, c]) => c.status === 'failed')
    .map(([key, c]) => ({ key, detail: c.detail }));
  const unknownCriteria = unknowns.map(([key, c]) => ({ key, detail: c.detail }));

  const sentences = [];
  sentences.push(`${scholarship.scholarship_name} is currently assessed as ${statusLabel.toLowerCase()}.`);
  if (matchedCriteria.length) sentences.push(`Satisfied: ${matchedCriteria.map((c) => c.detail).join(' ')}`);
  if (missingCriteria.length) sentences.push(`Not satisfied: ${missingCriteria.map((c) => c.detail).join(' ')}`);
  if (unknownCriteria.length) sentences.push(`Needs more information: ${unknownCriteria.map((c) => c.detail).join(' ')}`);
  sentences.push('This is an eligibility screening based on your profile, not an award decision by the provider.');

  const nextSteps = [];
  if (status === 'deadline_passed') nextSteps.push('This deadline has passed — look for the next intake.');
  if (unknownCriteria.length) nextSteps.push('Complete the missing profile information listed above, then re-run the check.');
  if (requiredDocs.length) nextSteps.push(`Prepare required documents: ${requiredDocs.join(', ')}.`);
  nextSteps.push('Verify every requirement on the provider\'s official page before applying.');

  return {
    scholarshipId: scholarship.id,
    matchScore: score,
    status,
    statusLabel,
    eligible: status === 'eligible' || status === 'likely_eligible',
    upcoming,
    criteriaWeights: CRITERIA_WEIGHTS,
    checks,
    matchedCriteria,
    missingCriteria,
    unknownCriteria,
    requiredDocuments: requiredDocs,
    explanation: sentences.join(' '),
    nextSteps
  };
}

module.exports = { evaluateScholarship, CRITERIA_WEIGHTS, normaliseGpa };
