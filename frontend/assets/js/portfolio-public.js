/* Public portfolio renderer — published data only, owner preview supported. */

import { api, downloadFile } from './api.js';
import { escapeHtml, formatDate, monthYear, initials, icon, toast } from './ui.js';

const root = document.getElementById('portfolioRoot');
const TEMPLATES = ['modern', 'minimal', 'creative', 'technical', 'academic', 'corporate'];

const SECTION_TITLES = {
  education: 'Education',
  skills: 'Skills & evidence',
  projects: 'Projects',
  certificates: 'Certificates',
  experience: 'Experience',
  achievements: 'Achievements',
  publications: 'Publications',
  links: 'Links',
  contact: 'Contact'
};

const params = new URLSearchParams(location.search);
const previewMode = params.get('preview') === '1';
const previewId = params.get('id');

function setMeta(title, description) {
  document.title = title;
  const set = (id, value) => { const el = document.getElementById(id); if (el) el.setAttribute(id.startsWith('og') ? 'content' : 'content', value); };
  set('portfolioDescription', description);
  set('ogTitle', title);
  set('ogDescription', description);
  const og = document.getElementById('ogTitle');
  if (og) og.setAttribute('content', title);
}

function externalLink(url, label, className = 'pf-link-card') {
  if (!url) return '';
  const safe = /^https?:\/\//i.test(url) ? url : `https://${url}`;
  return `<a class="${className}" href="${escapeHtml(safe)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)}</a>`;
}

function sectionWrapper(type, inner, count) {
  return `<section class="pf-section" id="${type}">
    <div class="pf-section-head"><h2>${escapeHtml(SECTION_TITLES[type] || type)}</h2>${count ? `<span class="pf-count">${count}</span>` : ''}</div>
    ${inner}
  </section>`;
}

function renderEducation(items) {
  if (!items.length) return '';
  return sectionWrapper('education', `<div class="pf-timeline">${items.map((item) => `
    <article class="pf-entry">
      <div class="pf-entry-top">
        <div><h3>${escapeHtml(item.degree)}</h3><span class="pf-org">${escapeHtml(item.institution)}</span></div>
        <time>${monthYear(item.startDate)} — ${item.status === 'ongoing' ? 'Present' : monthYear(item.endDate)}</time>
      </div>
      <p>${escapeHtml([item.field, item.gpa ? `GPA ${item.gpa}${item.scale ? `/${item.scale}` : ''}` : ''].filter(Boolean).join(' · '))}</p>
      ${item.description ? `<p>${escapeHtml(item.description)}</p>` : ''}
      ${item.achievements ? `<p><strong>Achievements:</strong> ${escapeHtml(item.achievements)}</p>` : ''}
    </article>`).join('')}</div>`, items.length);
}

function renderSkills(items) {
  if (!items.length) return '';
  const groups = new Map();
  for (const skill of items) {
    const key = skill.category || 'General';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(skill);
  }
  const body = [...groups.entries()].map(([group, skills]) => `
    <div class="pf-skill-group">
      <h3>${escapeHtml(group)}</h3>
      <div class="pf-skill-list">${skills.map((skill) => `
        <span class="pf-skill" title="${escapeHtml(`${skill.evidenceCount} evidence item(s) — ${skill.evidenceLabel}`)}">
          <i class="pf-evidence-dot ${skill.evidenceLevel === 'strong' ? 'pf-evidence-dot--verified' : skill.evidenceLevel === 'moderate' ? 'pf-evidence-dot--partial' : ''}"></i>
          <strong>${escapeHtml(skill.name)}</strong>
          <small>${escapeHtml(skill.level)}${skill.evidenceCount ? ` · ${skill.evidenceCount} proof` : ''}</small>
        </span>`).join('')}</div>
    </div>`).join('');
  return sectionWrapper('skills', `<div class="pf-skill-groups">${body}</div>`, items.length);
}

function renderProjects(items) {
  if (!items.length) return '';
  return sectionWrapper('projects', `<div class="pf-grid">${items.map((project) => `
    <article class="pf-card">
      <h3>${escapeHtml(project.name)}</h3>
      <p>${escapeHtml(project.description)}</p>
      ${project.role ? `<p class="pf-muted">${escapeHtml(project.role)}</p>` : ''}
      ${project.technologies ? `<div class="pf-chips">${String(project.technologies).split(',').map((tech) => `<span class="pf-chip">${escapeHtml(tech.trim())}</span>`).join('')}</div>` : ''}
      <div class="pf-card-links">
        ${project.projectUrl ? externalLink(project.projectUrl, 'Live project', '') : ''}
        ${project.demoUrl ? externalLink(project.demoUrl, 'Demo', '') : ''}
        ${project.githubUrl ? externalLink(project.githubUrl, 'Source code', '') : ''}
      </div>
    </article>`).join('')}</div>`, items.length);
}

function renderExperience(items) {
  if (!items.length) return '';
  return sectionWrapper('experience', `<div class="pf-timeline">${items.map((item) => `
    <article class="pf-entry">
      <div class="pf-entry-top">
        <div><h3>${escapeHtml(item.title)}</h3><span class="pf-org">${escapeHtml(item.organization)}${item.location ? ` · ${escapeHtml(item.location)}` : ''}</span></div>
        <time>${monthYear(item.startDate)} — ${item.endDate ? monthYear(item.endDate) : 'Present'}</time>
      </div>
      ${item.responsibilities ? `<p>${escapeHtml(item.responsibilities)}</p>` : ''}
      ${item.achievements ? `<ul>${String(item.achievements).split(/\n|; /).filter(Boolean).map((a) => `<li>${escapeHtml(a)}</li>`).join('')}</ul>` : ''}
      ${item.skillsUsed ? `<div class="pf-chips" style="margin-top:10px">${String(item.skillsUsed).split(',').map((s) => `<span class="pf-chip">${escapeHtml(s.trim())}</span>`).join('')}</div>` : ''}
    </article>`).join('')}</div>`, items.length);
}

function renderCertificates(items) {
  if (!items.length) return '';
  return sectionWrapper('certificates', `<div class="pf-list">${items.map((item) => `
    <div class="pf-list-item">
      <div><h3>${escapeHtml(item.name)}</h3><p>${escapeHtml(item.organization)}${item.credentialId ? ` · ID ${escapeHtml(item.credentialId)}` : ''}</p></div>
      <div style="text-align:right">
        <div class="pf-when">${formatDate(item.issueDate)}</div>
        ${item.credentialUrl ? externalLink(item.credentialUrl, 'Verify credential', 'pf-muted') : ''}
      </div>
    </div>`).join('')}</div>`, items.length);
}

function renderAchievements(items) {
  if (!items.length) return '';
  return sectionWrapper('achievements', `<div class="pf-grid">${items.map((item) => `
    <article class="pf-card">
      <h3>${escapeHtml(item.title)}</h3>
      <p>${escapeHtml(item.description || '')}</p>
      <div class="pf-card-links">
        <span class="pf-muted">${formatDate(item.date)}${item.category ? ` · ${escapeHtml(item.category)}` : ''}</span>
        ${item.url ? externalLink(item.url, 'Evidence', '') : ''}
      </div>
    </article>`).join('')}</div>`, items.length);
}

function renderLinks(items) {
  if (!items.length) return '';
  return sectionWrapper('links', `<div class="pf-links">${items.map((link) => `
    <a class="pf-link-card" href="${escapeHtml(/^https?:\/\//i.test(link.url) ? link.url : `https://${link.url}`)}" target="_blank" rel="noopener noreferrer">
      ${escapeHtml(link.platform)}<span>${escapeHtml(link.url)}</span>
    </a>`).join('')}</div>`, items.length);
}

function renderContact(person, links) {
  const methods = [
    person.email ? `<a class="pf-btn pf-btn--solid" href="mailto:${escapeHtml(person.email)}">${escapeHtml(person.email)}</a>` : '',
    person.phone ? `<a class="pf-btn pf-btn--ghost" href="tel:${escapeHtml(person.phone.replace(/\s/g, ''))}">${escapeHtml(person.phone)}</a>` : '',
    ...links.slice(0, 3).map((l) => `<a class="pf-btn pf-btn--ghost" href="${escapeHtml(/^https?:\/\//i.test(l.url) ? l.url : `https://${l.url}`)}" target="_blank" rel="noopener noreferrer">${escapeHtml(l.platform)}</a>`)
  ].filter(Boolean).join('');
  if (!methods) return '';
  return sectionWrapper('contact', `<div class="pf-contact-panel">
    <div><h3>Let's work together</h3><p>Open to conversations about roles, projects and learning opportunities.</p></div>
    <div class="pf-contact-methods">${methods}</div>
  </div>`);
}

function renderPortfolio(view) {
  const { portfolio, person } = view;
  const visible = new Set((view.sections || []).filter((s) => s.visible).map((s) => s.type));
  const aboutText = portfolio.about || person.careerSummary || '';
  const tagline = portfolio.tagline || person.headline || '';

  const template = TEMPLATES.includes(portfolio.template) ? portfolio.template : 'modern';
  document.body.className = `pf-body pf-template-${template}`;
  if (/^#[0-9a-f]{6}$/i.test(portfolio.accentColor || '')) {
    document.documentElement.style.setProperty('--pf-accent', portfolio.accentColor);
    document.documentElement.style.setProperty('--pf-accent-soft', `${portfolio.accentColor}1f`);
  }

  setMeta(
    `${person.name} · ${portfolio.title}`,
    (tagline || aboutText || `${person.name}'s portfolio`).slice(0, 158)
  );
  document.getElementById('brandName').textContent = person.name;

  const navTargets = ['intro', 'about', 'skills', 'projects', 'experience', 'education', 'contact']
    .filter((type) => (type === 'intro' || type === 'about' ? true : visible.has(type)));
  document.getElementById('navLinks').innerHTML = navTargets.map((type) => {
    const label = type === 'intro' ? 'About' : type === 'about' ? 'Summary' : SECTION_TITLES[type] || type;
    return `<a href="#${type === 'about' ? 'about' : type}">${escapeHtml(label)}</a>`;
  }).join('');

  const heroActions = [
    visible.has('contact') && person.email ? `<a class="pf-btn pf-btn--solid" href="#contact">${icon('mail')} Contact</a>` : '',
    visible.has('projects') && view.projects.length ? `<a class="pf-btn pf-btn--ghost" href="#projects">View projects</a>` : '',
    previewMode ? `<button class="pf-btn pf-btn--ghost" type="button" data-pdf>Download PDF</button>` : ''
  ].filter(Boolean).join('');

  const locationParts = [person.location].filter(Boolean);

  const hero = `<section class="pf-hero" id="intro">
    <div class="pf-hero-text">
      <span class="pf-eyebrow">${escapeHtml(portfolio.title)}</span>
      <h1>${escapeHtml(person.name)}</h1>
      ${person.headline ? `<p class="pf-headline">${escapeHtml(person.headline)}</p>` : ''}
      ${tagline && tagline !== person.headline ? `<p class="pf-tagline">${escapeHtml(tagline)}</p>` : ''}
      <div class="pf-meta-row">
        ${locationParts.length ? `<span>${icon('pin')}${escapeHtml(locationParts.join(' · '))}</span>` : ''}
        ${view.portfolio.views != null && !previewMode ? `<span>${icon('eye')}${view.portfolio.views} view${view.portfolio.views === 1 ? '' : 's'}</span>` : ''}
        ${view.skills.length ? `<span>${icon('zap')}${view.skills.length} skills documented</span>` : ''}
      </div>
      <div class="pf-hero-actions">${heroActions}</div>
    </div>
    <div class="pf-hero-photo">
      ${person.photo
        ? `<img src="${escapeHtml(person.photo)}" alt="Portrait of ${escapeHtml(person.name)}" loading="eager">`
        : `<div class="pf-photo-fallback" aria-hidden="true">${escapeHtml(initials(person.name))}</div>`}
    </div>
  </section>`;

  const aboutSection = aboutText || person.careerSummary
    ? `<section class="pf-section" id="about"><div class="pf-section-head"><h2>About</h2></div>
        <p class="pf-prose">${escapeHtml(aboutText)}</p>
        ${portfolio.about && person.careerSummary && portfolio.about !== person.careerSummary ? `<p class="pf-prose">${escapeHtml(person.careerSummary)}</p>` : ''}
      </section>`
    : '';

  const renderers = {
    skills: () => renderSkills(view.skills),
    projects: () => renderProjects(view.projects),
    experience: () => renderExperience(view.experience),
    education: () => renderEducation(view.education),
    certificates: () => renderCertificates(view.certificates),
    achievements: () => renderAchievements(view.achievements),
    links: () => renderLinks(view.links),
    contact: () => renderContact(person, view.links)
  };

  const ordered = (view.sections || [])
    .filter((s) => s.visible && renderers[s.type])
    .sort((a, b) => a.order - b.order)
    .map((s) => renderers[s.type]())
    .join('');

  root.innerHTML = `${hero}<div class="pf-main">${aboutSection}${ordered}</div>`;

  document.getElementById('navContact').hidden = !visible.has('contact') || !person.email;
  const pdfButtons = document.querySelectorAll('[data-pdf]');
  pdfButtons.forEach((button) => {
    button.addEventListener('click', () => {
      if (!portfolio.isPublished && !previewMode) return;
      downloadFile(`/api/portfolio/${previewId || 'current'}/pdf`, 'portfolio.pdf').catch((error) => toast(error.message, 'error'));
    });
  });
}

function renderError(message) {
  document.title = 'Portfolio unavailable · SkillProof';
  root.innerHTML = `<div class="pf-state">
    <h1>Portfolio unavailable</h1>
    <p>${escapeHtml(message)}</p>
    <a class="pf-btn pf-btn--solid" href="/">Go to SkillProof</a>
  </div>`;
}

async function load() {
  try {
    if (previewMode) {
      document.getElementById('previewBar').hidden = false;
      if (!previewId) return renderError('No portfolio was selected for preview.');
      const view = await api.get(`/api/portfolio/${encodeURIComponent(previewId)}/preview`);
      if (!view) return renderError('No portfolio has been created yet.');
      renderPortfolio(view);
      return;
    }

    const slug = decodeURIComponent(location.pathname.replace(/^\/portfolio\//, '').replace(/\/$/, ''));
    if (!slug) return renderError('This portfolio link is incomplete.');
    const view = await api.get(`/api/public/portfolio/${encodeURIComponent(slug)}`, { redirectOnAuth: false });
    if (!view) return renderError('Portfolio not found.');
    renderPortfolio(view);
  } catch (error) {
    renderError(error.status === 404 ? 'This portfolio is private, unpublished, or does not exist.' : error.message);
  }
}

load();
