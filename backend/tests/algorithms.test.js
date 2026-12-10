'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { evidenceStrength, skillMatches } = require('../algorithms/skills');
const { analysePortfolio, evaluateCompleteness, analyseGoal } = require('../algorithms/portfolio');
const { analyseSkillGaps } = require('../algorithms/skillGap');
const { evaluateJob } = require('../algorithms/jobMatch');
const { evaluateScholarship, normaliseGpa } = require('../algorithms/scholarship');

function evidence(type, title = `${type} item`) {
  return { evidence_type: type, title, external_url: null };
}

function skill(name, level, evidenceItems = []) {
  return {
    id: name.length,
    skill_name: name,
    skill_category: 'Technical',
    proficiency_level: level,
    experience_months: 12,
    description: `Used ${name} in production-style projects.`,
    evidence: evidenceItems
  };
}

function fullSnapshot(overrides = {}) {
  const skills = [
    skill('React', 'advanced', [evidence('project', 'Portfolio app'), evidence('experience')]),
    skill('Node.js', 'advanced', [evidence('project', 'API service')]),
    skill('TypeScript', 'intermediate', [evidence('project')]),
    skill('SQL', 'intermediate', [evidence('project')]),
    skill('Git/GitHub', 'advanced', [evidence('external_link')]),
    skill('CSS', 'advanced', [evidence('project')])
  ];

  return {
    user: { full_name: 'Test User', email: 'test@example.com', date_of_birth: '2000-01-01' },
    profile: {
      professional_headline: 'Frontend developer',
      about_me: 'I build accessible interfaces.',
      career_summary: 'Two years of project work.',
      country: 'Pakistan',
      profile_photo: '1/photo.jpg',
      preferred_job_role: 'frontend-developer',
      phone: '+92 300 0000000',
      preferred_location: 'Lahore',
      work_preference: 'remote',
      financial_need: 'high'
    },
    goals: [{ target_role_key: 'frontend-developer' }],
    primaryGoal: { target_role_key: 'frontend-developer' },
    education: [{
      degree_level: 'undergraduate',
      field_of_study: 'Computer Science',
      gpa: 3.6,
      grading_scale: 4,
      start_date: '2021-09-01',
      end_date: '2025-06-30',
      academic_description: 'Focused on web engineering.',
      academic_achievements: 'Dean\'s list',
      document_path: null
    }],
    skills,
    projects: [
      { project_name: 'Portfolio app', description: 'React portfolio', technologies: 'React, CSS', github_url: 'https://github.com/example/portfolio', live_demo_url: null, project_url: null },
      { project_name: 'API service', description: 'Node API', technologies: 'Node.js, SQL', github_url: 'https://github.com/example/api', live_demo_url: null, project_url: null }
    ],
    certificates: [
      { certificate_name: 'Meta React', issuing_organization: 'Meta', issue_date: '2024-01-01', credential_url: 'https://example.com/cert' },
      { certificate_name: 'SQL Fundamentals', issuing_organization: 'Example Academy', issue_date: '2024-02-01', credential_url: null }
    ],
    experience: [{
      job_title: 'Frontend Intern',
      organization: 'Acme',
      start_date: '2023-01-01',
      end_date: '2023-12-31',
      responsibilities: 'Built React screens.',
      achievements: 'Reduced load time by 20%.',
      skills_used: 'React, TypeScript'
    }],
    achievements: [{ achievement_title: 'Hackathon winner', description: 'First place', achievement_date: '2024-03-01', evidence_url: null }],
    links: [
      { platform: 'linkedin', profile_url: 'https://linkedin.com/in/example', verification_status: 'self_reported' },
      { platform: 'github', profile_url: 'https://github.com/example', verification_status: 'self_reported' }
    ],
    evidence: [
      evidence('project'), evidence('project'), evidence('certificate'),
      { evidence_type: 'document', title: 'Transcript', file_path: '1/transcript.pdf' },
      { evidence_type: 'document', title: 'CV', file_path: '1/cv.pdf' }
    ],
    ...overrides
  };
}

const EMPTY_SNAPSHOT = {
  user: { full_name: 'New User', email: 'new@example.com', date_of_birth: null },
  profile: null,
  goals: [],
  primaryGoal: null,
  education: [],
  skills: [],
  projects: [],
  certificates: [],
  experience: [],
  achievements: [],
  links: [],
  evidence: [],
  portfolio: null
};

const ROLE = {
  role_key: 'frontend-developer',
  role_name: 'Frontend Developer',
  skills: [
    { skill_name: 'React', min_proficiency: 'intermediate', importance: 3, requirement_type: 'required' },
    { skill_name: 'TypeScript', min_proficiency: 'advanced', importance: 2, requirement_type: 'required' },
    { skill_name: 'CSS', min_proficiency: 'intermediate', importance: 1, requirement_type: 'preferred' }
  ]
};

test('skill matching treats common aliases as the same skill', () => {
  assert.equal(skillMatches('JS', 'JavaScript'), true);
  assert.equal(skillMatches('ReactJS', 'React'), true);
  assert.equal(skillMatches('MySQL', 'SQL'), true);
  assert.equal(skillMatches('React', 'Angular'), false);
});

test('evidence strength requires diversity before it can be strong', () => {
  const one = evidenceStrength([evidence('project')]);
  assert.equal(one.level, 2);
  assert.equal(one.label, 'Good evidence');

  const diverse = evidenceStrength([evidence('project'), evidence('experience')]);
  assert.equal(diverse.level, 3);
  assert.equal(diverse.label, 'Strong evidence');

  assert.equal(evidenceStrength([]).level, 0);
});

test('completeness is 0 for an empty profile and 100 for a fully documented one', () => {
  assert.equal(evaluateCompleteness(EMPTY_SNAPSHOT).score, 0);
  const full = evaluateCompleteness(fullSnapshot());
  assert.equal(full.score, 100, JSON.stringify(full.sections.map((s) => [s.key, s.earned, s.max])));
  assert.equal(full.earned, full.max);
});

test('overall portfolio score is explainable and bounded', () => {
  const analysis = analysePortfolio(fullSnapshot(), ROLE);
  assert.ok(analysis.overall >= 0 && analysis.overall <= 100);
  assert.equal(analysis.completeness.score, 100);
  assert.equal(analysis.scores.completeness, 100);
  assert.equal(analysis.evidence.coveragePercent, 100);
  assert.ok(Array.isArray(analysis.recommendations));
  assert.ok(analysePortfolio(EMPTY_SNAPSHOT, null).recommendations.length > 0);
  assert.match(analysis.summary, /portfolio scores/i);
});

test('goal analysis separates covered, partial and missing skills', () => {
  const goal = analyseGoal(fullSnapshot(), {
    ...ROLE,
    skills: [
      ...ROLE.skills,
      { skill_name: 'Angular', min_proficiency: 'intermediate', importance: 2, requirement_type: 'required' }
    ]
  });
  assert.equal(goal.configured, true);
  assert.deepEqual(goal.covered.map((c) => c.skill), ['React', 'CSS']);
  assert.deepEqual(goal.partial.map((c) => c.skill), ['TypeScript']);
  assert.deepEqual(goal.missing.map((c) => c.skill), ['Angular']);
  assert.ok(goal.score > 0 && goal.score < 100);
});

test('skill gap report produces a roadmap task per recommendation', () => {
  const gaps = analyseSkillGaps(fullSnapshot(), ROLE);
  assert.equal(gaps.configured, true);
  assert.equal(gaps.gaps.length, 1);
  assert.equal(gaps.gaps[0].skill, 'TypeScript');
  assert.equal(gaps.gaps[0].status, 'below_level');
  assert.ok(gaps.readinessScore > 0 && gaps.readinessScore < 100);
  assert.ok(gaps.roadmapTasks.length >= gaps.recommendations.length);
  assert.ok(gaps.roadmapTasks.every((task) => task.taskTitle && task.taskType));
});

test('job matching marks an applicant eligible only when mandatory skills are met', () => {
  const job = {
    id: 1,
    title: 'Frontend Developer',
    work_type: 'remote',
    location: 'Remote',
    min_education: 'undergraduate',
    min_experience_months: 6,
    target_role_key: 'frontend-developer',
    deadline: '2099-12-31',
    status: 'open'
  };
  const requirements = [
    { skill_name: 'React', requirement_type: 'required', is_mandatory: true, min_proficiency: 'intermediate' },
    { skill_name: 'TypeScript', requirement_type: 'preferred', is_mandatory: false, min_proficiency: 'intermediate' }
  ];
  const match = evaluateJob(fullSnapshot(), job, requirements);
  assert.equal(match.eligibility, 'eligible');
  assert.ok(match.matchScore >= 80, `score was ${match.matchScore}`);
  assert.equal(match.education.score, 100);
  assert.ok(match.experience.userMonths >= 6);

  const blocked = evaluateJob(fullSnapshot(), job, [
    ...requirements,
    { skill_name: 'Angular', requirement_type: 'required', is_mandatory: true, min_proficiency: 'intermediate' }
  ]);
  assert.equal(blocked.eligibility, 'not_eligible');
  assert.deepEqual(blocked.mandatoryMissing, ['Angular']);
  assert.ok(blocked.explanation.includes('Missing required skills'));
});

test('a closed job is never labelled ready to apply', () => {
  const match = evaluateJob(fullSnapshot(), {
    id: 2, title: 'Old role', work_type: 'remote', min_education: 'none', min_experience_months: 0,
    target_role_key: 'frontend-developer', deadline: '2020-01-01', status: 'expired'
  }, [
    { skill_name: 'React', requirement_type: 'required', is_mandatory: true, min_proficiency: 'beginner' }
  ]);
  assert.equal(match.expired, true);
  assert.equal(match.readiness, 'Closed — deadline has passed');
});

test('GPA normalisation compares across grading scales', () => {
  assert.ok(Math.abs(normaliseGpa(3.6, 4) - 3.6) < 1e-9);
  assert.ok(Math.abs(normaliseGpa(90, 100) - 3.6) < 1e-9);
  assert.equal(normaliseGpa(null, 4), null);
});

function scholarship(overrides = {}) {
  return {
    id: 1,
    scholarship_name: 'Merit Award',
    provider: 'Example Foundation',
    eligible_nationalities: 'Pakistan',
    degree_level: 'undergraduate',
    eligible_fields: 'Computer Science',
    min_gpa: 3.0,
    gpa_scale: 4,
    min_age: 18,
    max_age: 30,
    financial_need_required: true,
    required_documents: 'Transcript, CV',
    deadline: '2099-12-31',
    opening_date: null,
    ...overrides
  };
}

test('scholarship is eligible only when every hard criterion is met', () => {
  const result = evaluateScholarship(fullSnapshot(), scholarship());
  assert.equal(result.status, 'eligible');
  assert.equal(result.checks.nationality.status, 'met');
  assert.equal(result.checks.gpa.status, 'met');
  assert.equal(result.checks.financialNeed.status, 'met');
  assert.ok(result.matchScore > 0);
  assert.match(result.explanation, /not an award decision/i);
});

test('scholarship reports missing profile facts instead of guessing', () => {
  const unknown = evaluateScholarship(fullSnapshot({ profile: { ...fullSnapshot().profile, country: null, financial_need: null } }), scholarship());
  assert.equal(unknown.status, 'more_info_required');
  assert.equal(unknown.checks.nationality.status, 'unknown');
  assert.equal(unknown.checks.financialNeed.status, 'unknown');
  assert.equal(unknown.eligible, false);
});

test('scholarship hard failures and passed deadlines are explicit', () => {
  const nationality = evaluateScholarship(fullSnapshot(), scholarship({ eligible_nationalities: 'India' }));
  assert.equal(nationality.status, 'not_eligible');
  assert.equal(nationality.checks.nationality.status, 'failed');

  const expired = evaluateScholarship(fullSnapshot(), scholarship({ deadline: '2020-01-01' }));
  assert.equal(expired.status, 'deadline_passed');
  assert.equal(expired.eligible, false);
});
