'use strict';

const bcrypt = require('bcryptjs');
const { pool, query, one, transaction } = require('../backend/config/db');
const config = require('../backend/config/env');
const { ROLES } = require('./seeders/career-roles');
const { JOBS, SCHOLARSHIPS } = require('./seeders/demo-opportunities');

const DEMO_EMAIL = 'student@skillproof.demo';
const DEMO_PASSWORD = 'Demo@12345';

function iso(offsetDays) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

async function seedCareerRoles() {
  for (const role of ROLES) {
    await query(
      `INSERT INTO career_roles (role_key, role_name, category, description, min_education)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE role_name = VALUES(role_name), category = VALUES(category),
         description = VALUES(description), min_education = VALUES(min_education)`,
      [role.key, role.name, role.category, role.description, role.minEducation]
    );
    for (const [skill, type, importance, level, resource] of role.skills) {
      await query(
        `INSERT INTO career_role_skills (role_key, skill_name, requirement_type, importance, min_proficiency, resource_url)
         VALUES (?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE requirement_type = VALUES(requirement_type), importance = VALUES(importance),
           min_proficiency = VALUES(min_proficiency), resource_url = VALUES(resource_url)`,
        [role.key, skill, type, importance, level, resource]
      );
    }
  }
  console.log(`[skillproof] Career roles seeded (${ROLES.length} roles).`);
}

async function seedDemoJobs() {
  await query("DELETE FROM jobs WHERE is_demo = 1 AND verification_status = 'demo'");
  for (const job of JOBS) {
    const result = await query(
      `INSERT INTO jobs
        (title, company_name, description, location, work_type, experience_level, employment_type,
         min_experience_months, min_education, education_requirements, experience_requirements,
         salary_min, salary_max, salary_currency, application_url, source_name, source_url,
         target_role_key, date_posted, deadline, verification_status, last_verified_at, status, is_demo)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,NULL,?,NULL,?,?,?, 'demo', NOW(), 'open', 1)`,
      [
        job.title, job.company, job.description, job.location, job.workType, job.experienceLevel,
        job.employmentType, job.minExperienceMonths, job.minEducation, job.education, job.experience,
        job.salaryMin, job.salaryMax, job.currency, 'SkillProof Demo Dataset', job.roleKey,
        iso(-12), iso(45)
      ]
    );
    const jobId = result.insertId;
    for (const [skill, type, mandatory, level] of job.skills) {
      await query(
        `INSERT INTO job_required_skills (job_id, skill_name, requirement_type, is_mandatory, min_proficiency)
         VALUES (?, ?, ?, ?, ?)`,
        [jobId, skill, type, mandatory, level]
      );
    }
  }
  console.log(`[skillproof] Demo jobs seeded (${JOBS.length} records, labelled DEMO).`);
}

async function seedDemoScholarships() {
  await query("DELETE FROM scholarships WHERE is_demo = 1 AND verification_status = 'demo'");
  for (const item of SCHOLARSHIPS) {
    await query(
      `INSERT INTO scholarships
        (scholarship_name, provider, scholarship_type, description, country, institution,
         eligible_nationalities, eligible_countries, degree_level, eligible_fields,
         min_gpa, gpa_scale, min_age, max_age, financial_need_required, funding_type,
         funding_amount, funding_currency, funding_coverage, required_documents,
         opening_date, deadline, official_url, source_url, verification_status, last_verified_at, status, is_demo)
       VALUES (?,?,?,?,?,NULL,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,NULL,?, 'demo', NOW(), 'open', 1)`,
      [
        item.name, item.provider, item.type, item.description, item.country,
        item.nationalities, item.country, item.degreeLevel, item.fields,
        item.minGpa, item.gpaScale, item.minAge || null, item.maxAge || null,
        item.financialNeed || 0, item.fundingType, item.amount || null, item.currency,
        item.coverage, item.documents, iso(-20), iso(60), 'SkillProof Demo Dataset'
      ]
    );
  }
  console.log(`[skillproof] Demo scholarships seeded (${SCHOLARSHIPS.length} records, labelled DEMO).`);
}

async function seedDemoUser() {
  const existing = await one('SELECT id FROM users WHERE email = ?', [DEMO_EMAIL]);
  if (existing) {
    console.log('[skillproof] Demo account already exists — skipping demo profile.');
    return;
  }

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);

  await transaction(async (conn) => {
    const userResult = await query(
      `INSERT INTO users (full_name, email, password_hash, role, user_type, date_of_birth)
       VALUES (?, ?, ?, 'user', 'student', '2003-04-18')`,
      ['Ayesha Khan', DEMO_EMAIL, passwordHash], conn
    );
    const userId = userResult.insertId;

    await query(
      `INSERT INTO user_profiles
        (user_id, professional_headline, about_me, career_summary, country, city,
         preferred_job_role, preferred_industry, preferred_location, work_preference,
         experience_level, profile_visibility, onboarding_step, onboarding_completed)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,10,1)`,
      [
        userId,
        'Frontend Developer in training · BS Computer Science',
        'Computer science student at University of Mianwali who enjoys turning ideas into accessible, responsive interfaces. I document my work publicly and pair every skill with real project evidence.',
        'Third-year CS student targeting frontend roles, with internship experience and two shipped web projects.',
        'Pakistan', 'Mianwali', 'Frontend Developer', 'Software & Technology', 'Lahore',
        'hybrid', 'entry', 'public'
      ], conn
    );

    await query(
      `INSERT INTO career_goals (user_id, goal_type, goal_title, target_role_key, description, priority)
       VALUES (?, 'job', 'Frontend Developer', 'frontend-developer', 'Secure a junior frontend role after graduation.', 1),
              (?, 'internship', 'Frontend Internship', 'frontend-developer', 'Gain a structured internship before final year.', 2),
              (?, 'scholarship', 'Undergraduate computing scholarship', NULL, 'Funding for final year tuition.', 3)`,
      [userId, userId, userId], conn
    );

    await query(
      `INSERT INTO education
        (user_id, institution, degree, field_of_study, degree_level, start_date, end_date,
         education_status, gpa, grading_scale, academic_description)
       VALUES (?, 'University of Mianwali', 'BS Computer Science', 'Computer Science', 'undergraduate',
               '2022-09-01', '2026-06-30', 'ongoing', 3.55, 4.00, 'Coursework in algorithms, databases, web engineering and software design.')`,
      [userId], conn
    );

    const skills = [
      ['HTML', 'Frontend', 'expert', 30, 'Semantic markup for three shipped projects.'],
      ['CSS', 'Frontend', 'advanced', 30, 'Responsive layouts, Flexbox and Grid.'],
      ['JavaScript', 'Frontend', 'intermediate', 24, 'DOM work, fetch and small components.'],
      ['Git/GitHub', 'Tools', 'intermediate', 18, 'Branching, pull requests and repositories.'],
      ['Figma', 'Design', 'intermediate', 12, 'Interface mockups and components.'],
      ['React', 'Frontend', 'beginner', 3, 'Currently learning components and hooks.'],
      ['Python', 'Programming', 'beginner', 6, 'Coursework only — no project evidence yet.']
    ];
    const skillIds = {};
    for (const [name, category, level, months, desc] of skills) {
      const r = await query(
        `INSERT INTO skills (user_id, skill_name, skill_category, proficiency_level, experience_months, description)
         VALUES (?,?,?,?,?,?)`,
        [userId, name, category, level, months, desc], conn
      );
      skillIds[name] = r.insertId;
    }

    const projects = [
      ['Campus Event Portal', 'A responsive portal where university societies publish events and students register. Built end to end during a semester project.', 'HTML, CSS, JavaScript, MySQL, Node.js', 'Web Application', 'Full-stack developer', '2024-02-01', '2024-05-20', 'https://github.com/demo/campus-events'],
      ['Weather Dashboard', 'A small dashboard that consumes a public weather API and renders a five-day forecast with saved locations.', 'JavaScript, REST APIs, CSS', 'Web Application', 'Frontend developer', '2024-09-01', '2024-10-10', 'https://github.com/demo/weather-dashboard'],
      ['Personal Portfolio', 'A static portfolio site presenting projects, certificates and contact details.', 'HTML, CSS, JavaScript', 'Portfolio', 'Designer and developer', '2023-11-01', '2023-12-01', 'https://github.com/demo/portfolio']
    ];
    const projectIds = [];
    for (const p of projects) {
      const r = await query(
        `INSERT INTO projects
          (user_id, project_name, description, technologies, project_category, project_role,
           start_date, end_date, project_url, github_url)
         VALUES (?,?,?,?,?,?,?,?,?,?)`,
        [userId, ...p, null, p[7]], conn
      );
      projectIds.push(r.insertId);
    }

    const certs = [
      ['Responsive Web Design', 'freeCodeCamp', '2023-08-14', 'https://www.freecodecamp.org/'],
      ['JavaScript Algorithms and Data Structures', 'freeCodeCamp', '2024-01-22', 'https://www.freecodecamp.org/']
    ];
    const certIds = [];
    for (const [name, org, date, url] of certs) {
      const r = await query(
        `INSERT INTO certificates (user_id, certificate_name, issuing_organization, issue_date, credential_url)
         VALUES (?,?,?,?,?)`,
        [userId, name, org, date, url], conn
      );
      certIds.push(r.insertId);
    }

    const expResult = await query(
      `INSERT INTO work_experience
        (user_id, organization, job_title, employment_type, location, start_date, end_date,
         responsibilities, achievements, skills_used)
       VALUES (?, 'Mianwali Digital Studio', 'Web Development Intern', 'internship', 'Mianwali, Pakistan',
               '2024-06-01', '2024-08-31',
               'Implemented responsive marketing pages and maintained an existing component library.',
               'Reduced a landing page load time by restructuring assets; shipped four client pages.',
               'HTML, CSS, JavaScript, Git/GitHub')`,
      [userId], conn
    );

    await query(
      `INSERT INTO achievements (user_id, achievement_title, category, description, achievement_date, evidence_url)
       VALUES (?, 'Second place — University Hackathon 2024', 'competition',
               'Team built a campus navigation prototype in 36 hours; awarded second place by the faculty panel.',
               '2024-03-16', 'https://github.com/demo/hackathon-navigation')`,
      [userId], conn
    );

    await query(
      `INSERT INTO professional_links (user_id, platform, profile_url)
       VALUES (?, 'github', 'https://github.com/demo'), (?, 'linkedin', 'https://www.linkedin.com/in/demo')`,
      [userId, userId], conn
    );

    // Evidence library — every mapping is explicit so coverage is explainable.
    const evidenceRows = [
      ['project', 'Campus Event Portal repository', 'Semester project with database and API layer.', null, 'https://github.com/demo/campus-events', String(projectIds[0]), ['HTML', 'CSS', 'JavaScript']],
      ['project', 'Weather Dashboard source code', 'Fetches a public API and manages UI state.', null, 'https://github.com/demo/weather-dashboard', String(projectIds[1]), ['JavaScript']],
      ['project', 'Personal portfolio site', 'Public portfolio with project write-ups.', null, 'https://github.com/demo/portfolio', String(projectIds[2]), ['HTML', 'CSS']],
      ['certificate', 'Responsive Web Design certificate', 'freeCodeCamp certification covering responsive layout.', null, 'https://www.freecodecamp.org/', String(certIds[0]), ['HTML', 'CSS']],
      ['certificate', 'JavaScript Algorithms certificate', 'freeCodeCamp certification covering core JavaScript.', null, 'https://www.freecodecamp.org/', String(certIds[1]), ['JavaScript']],
      ['experience', 'Web Development Internship', 'Four months of applied frontend work at a studio.', null, null, String(expResult.insertId), ['HTML', 'CSS', 'JavaScript', 'Git/GitHub']],
      ['achievement', 'University Hackathon — second place', 'Competitive build under time pressure.', null, 'https://github.com/demo/hackathon-navigation', null, ['JavaScript']],
      ['external_link', 'GitHub profile', 'Public repositories demonstrating version control practice.', null, 'https://github.com/demo', null, ['Git/GitHub']]
    ];
    for (const [type, title, description, filePath, url, sourceRef, linkedSkills] of evidenceRows) {
      const ev = await query(
        `INSERT INTO evidence (user_id, evidence_type, title, description, file_path, external_url, source_ref, verification_status)
         VALUES (?,?,?,?,?,?,?, 'self_reported')`,
        [userId, type, title, description, filePath, url, sourceRef], conn
      );
      for (const skill of linkedSkills) {
        await query(
          'INSERT INTO skill_evidence (skill_id, evidence_id, relevance_type) VALUES (?, ?, ?)',
          [skillIds[skill], ev.insertId, 'supporting'], conn
        );
      }
    }

    const portfolio = await query(
      `INSERT INTO portfolios
        (user_id, portfolio_title, slug, template_name, accent_color, hero_tagline, about_section,
         visibility, is_published, show_email, show_phone)
       VALUES (?, 'Ayesha Khan — Frontend Developer', 'ayesha-khan', 'technical', '#3B82F6',
               'Computer science student building accessible, evidence-backed web interfaces.',
               'I am a third-year computer science student at University of Mianwali. My work focuses on responsive frontend engineering, and every skill below links to the project, certificate or experience that supports it.',
               'public', 1, 0, 0)`,
      [userId], conn
    );
    const sections = ['intro', 'education', 'skills', 'projects', 'certificates', 'experience', 'achievements', 'links', 'contact'];
    for (let i = 0; i < sections.length; i += 1) {
      await query(
        'INSERT INTO portfolio_sections (portfolio_id, section_type, display_order, is_visible) VALUES (?, ?, ?, 1)',
        [portfolio.insertId, sections[i], i], conn
      );
    }

    await query(
      `INSERT INTO notifications (user_id, notification_type, title, message, link)
       VALUES (?, 'welcome', 'Welcome to SkillProof', 'Finish your onboarding checklist to unlock portfolio analysis.', '#/profile'),
              (?, 'opportunity', 'Demo opportunities are available', 'Explore labelled sample jobs and scholarships to see matching in action.', '#/jobs')`,
      [userId, userId], conn
    );
  });

  console.log(`[skillproof] Demo account ready: ${DEMO_EMAIL} / ${DEMO_PASSWORD} (DEMO DATA).`);
}

async function main() {
  await seedCareerRoles();

  if (config.demoData) {
    await seedDemoJobs();
    await seedDemoScholarships();
    await seedDemoUser();
  } else {
    console.log('[skillproof] DEMO_DATA=false — opportunities and demo account were not seeded.');
  }

  await pool.end();
  console.log('[skillproof] Seeding complete.');
}

main().catch(async (err) => {
  console.error('[skillproof] Seeding failed:', err.message);
  try { await pool.end(); } catch (_) { /* noop */ }
  process.exit(1);
});
