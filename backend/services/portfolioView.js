'use strict';

const { query, one } = require('../config/db');
const { gatherProfile } = require('./profileData');
const { evidenceStrength } = require('../algorithms/skills');

/**
 * Assemble the data used by the portfolio preview, public page and PDF.
 * Public responses deliberately omit internal ids, file paths, private phone
 * numbers and email addresses unless the owner opted in.
 */
async function buildPortfolioView(userId, { publicView = false } = {}) {
  const snapshot = await gatherProfile(userId);
  const portfolio = snapshot.portfolio;
  if (!portfolio) return null;

  const sections = await query(
    'SELECT section_type, display_order, is_visible FROM portfolio_sections WHERE portfolio_id = ? ORDER BY display_order ASC',
    [portfolio.id]
  );

  const profile = snapshot.profile || {};
  const links = snapshot.links.map((l) => ({
    platform: l.platform,
    url: l.profile_url,
    verification: l.verification_status
  }));

  const skills = snapshot.skills.map((skill) => {
    const strength = evidenceStrength(skill.evidence || []);
    return {
      name: skill.skill_name,
      category: skill.skill_category,
      level: skill.proficiency_level,
      months: skill.experience_months,
      description: skill.description,
      evidenceLevel: strength.level,
      evidenceLabel: strength.label,
      evidenceCount: (skill.evidence || []).length,
      evidence: strength.items.map((i) => ({ type: i.evidence_type, title: i.title, url: i.external_url || null }))
    };
  });

  const education = snapshot.education.map((e) => ({
    institution: e.institution,
    degree: e.degree,
    field: e.field_of_study,
    level: e.degree_level,
    startDate: e.start_date,
    endDate: e.end_date,
    status: e.education_status,
    gpa: e.gpa,
    scale: e.grading_scale,
    description: e.academic_description,
    achievements: e.academic_achievements,
    document: !publicView ? e.document_path : undefined
  }));

  const projects = snapshot.projects.map((p) => ({
    name: p.project_name,
    description: p.description,
    technologies: p.technologies,
    category: p.project_category,
    role: p.project_role,
    startDate: p.start_date,
    endDate: p.end_date,
    projectUrl: p.project_url,
    githubUrl: p.github_url,
    demoUrl: p.live_demo_url,
    image: !publicView ? p.image_path : undefined
  }));

  const certificates = snapshot.certificates.map((c) => ({
    name: c.certificate_name,
    organization: c.issuing_organization,
    issueDate: c.issue_date,
    expirationDate: c.expiration_date,
    credentialId: c.credential_id,
    credentialUrl: c.credential_url,
    file: !publicView ? c.file_path : undefined
  }));

  const experience = snapshot.experience.map((e) => ({
    organization: e.organization,
    title: e.job_title,
    employmentType: e.employment_type,
    location: e.location,
    startDate: e.start_date,
    endDate: e.end_date,
    responsibilities: e.responsibilities,
    achievements: e.achievements,
    skillsUsed: e.skills_used
  }));

  const achievements = snapshot.achievements.map((a) => ({
    title: a.achievement_title,
    category: a.category,
    description: a.description,
    date: a.achievement_date,
    url: a.evidence_url
  }));

  const view = {
    portfolio: {
      title: portfolio.portfolio_title,
      slug: portfolio.slug,
      template: portfolio.template_name,
      accentColor: portfolio.accent_color,
      tagline: portfolio.hero_tagline,
      about: portfolio.about_section || profile.about_me,
      visibility: portfolio.visibility,
      isPublished: Boolean(portfolio.is_published),
      views: portfolio.view_count
    },
    person: {
      name: snapshot.user.full_name,
      headline: profile.professional_headline,
      location: [profile.city, profile.country].filter(Boolean).join(', '),
      careerSummary: profile.career_summary,
      photo: profile.profile_photo ? `/api/uploads/${profile.profile_photo}` : null
    },
    sections: sections.map((s) => ({ type: s.section_type, visible: Boolean(s.is_visible), order: s.display_order })),
    education,
    skills,
    projects,
    certificates,
    experience,
    achievements,
    links
  };

  if (!publicView || portfolio.show_email) view.person.email = snapshot.user.email;
  if (!publicView || portfolio.show_phone) view.person.phone = profile.phone || null;

  return view;
}

async function portfolioBySlug(slug) {
  return one('SELECT * FROM portfolios WHERE slug = ?', [slug]);
}

module.exports = { buildPortfolioView, portfolioBySlug };
