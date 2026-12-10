/* Ten-step profile wizard with autosaved progress and real persistence. */

import { api } from './api.js';
import {
  $, $$, escapeHtml, toast, icon, openFormModal, confirmDialog,
  formHtml, titleCase, formatDate, emptyState
} from './ui.js';

const state = {
  step: 0,
  user: null,
  profile: null,
  goals: [],
  careerRoles: [],
  lists: {},
  portfolio: null
};

const SELECT = {
  degree: [
    { value: 'high_school', label: 'High school' },
    { value: 'diploma', label: 'Diploma' },
    { value: 'undergraduate', label: "Bachelor's (undergraduate)" },
    { value: 'masters', label: "Master's" },
    { value: 'phd', label: 'PhD' },
    { value: 'other', label: 'Other' }
  ],
  status: [
    { value: 'ongoing', label: 'Ongoing' },
    { value: 'completed', label: 'Completed' },
    { value: 'incomplete', label: 'Incomplete' }
  ],
  level: [
    { value: 'beginner', label: 'Beginner' },
    { value: 'intermediate', label: 'Intermediate' },
    { value: 'advanced', label: 'Advanced' },
    { value: 'expert', label: 'Expert' }
  ],
  employment: [
    { value: 'full_time', label: 'Full time' },
    { value: 'part_time', label: 'Part time' },
    { value: 'internship', label: 'Internship' },
    { value: 'freelance', label: 'Freelance' },
    { value: 'volunteer', label: 'Volunteer' },
    { value: 'contract', label: 'Contract' }
  ],
  achievement: [
    { value: 'academic', label: 'Academic' },
    { value: 'award', label: 'Award' },
    { value: 'competition', label: 'Competition' },
    { value: 'publication', label: 'Publication' },
    { value: 'volunteer', label: 'Volunteer' },
    { value: 'leadership', label: 'Leadership' },
    { value: 'other', label: 'Other' }
  ],
  platform: [
    { value: 'linkedin', label: 'LinkedIn' },
    { value: 'github', label: 'GitHub' },
    { value: 'upwork', label: 'Upwork' },
    { value: 'behance', label: 'Behance' },
    { value: 'dribbble', label: 'Dribbble' },
    { value: 'website', label: 'Personal website' },
    { value: 'kaggle', label: 'Kaggle' },
    { value: 'stackoverflow', label: 'Stack Overflow' },
    { value: 'other', label: 'Other' }
  ]
};

const STEPS = [
  { key: 'personal', name: 'Personal information' },
  { key: 'goals', name: 'Career goals' },
  { key: 'education', name: 'Education' },
  { key: 'skills', name: 'Skills' },
  { key: 'projects', name: 'Projects' },
  { key: 'certificates', name: 'Certificates' },
  { key: 'experience', name: 'Experience' },
  { key: 'achievements', name: 'Achievements' },
  { key: 'links', name: 'Professional links' },
  { key: 'review', name: 'Review & finish' }
];

async function bootstrap() {
  const session = await api.me();
  if (!session?.user) {
    location.href = '/auth.html?next=/onboarding';
    return;
  }
  const data = await api.get('/api/profile');
  state.user = data.user;
  state.profile = data.profile || {};
  state.goals = data.goals || [];
  state.careerRoles = data.careerRoles || [];
  state.step = Math.min(9, Math.max(0, (state.profile.onboarding_step || 1) - 1));
  renderSteps();
  await renderStep();
}

function renderSteps() {
  $('#wizardSteps').innerHTML = STEPS.map((step, index) => {
    const classes = ['wizard-step'];
    if (index === state.step) classes.push('is-active');
    if (index < state.step) classes.push('is-done');
    return `<li class="${classes.join(' ')}" data-step="${index}">
      <span class="num">${index < state.step ? '✓' : index + 1}</span>
      <span class="label">${escapeHtml(step.name)}</span>
    </li>`;
  }).join('');
  $$('#wizardSteps .wizard-step').forEach((el) => {
    el.addEventListener('click', () => {
      const index = Number(el.dataset.step);
      if (index <= state.step) goTo(index);
    });
  });
  $('#stepCurrent').textContent = state.step + 1;
  $('#stepName').textContent = STEPS[state.step].name;
  $('#wizardProgress').style.width = `${((state.step + 1) / STEPS.length) * 100}%`;
}

async function goTo(index, { saveStep = true } = {}) {
  state.step = index;
  renderSteps();
  if (saveStep) {
    api.put('/api/profile/onboarding', { step: index + 1, completed: false }).catch(() => {});
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
  await renderStep();
}

function shell({ title, lead, body, nextLabel = 'Continue', showBack = true }) {
  const panel = $('#wizardPanel');
  panel.innerHTML = `
    <h1>${escapeHtml(title)}</h1>
    <p class="lead">${escapeHtml(lead)}</p>
    ${body}
    <div class="wizard-nav">
      <button class="btn btn--ghost btn--sm" id="wizBack" ${state.step === 0 || !showBack ? 'disabled' : ''}>${icon('arrowLeft')} Back</button>
      <div class="row" style="gap:8px">
        <button class="btn btn--quiet btn--sm" id="wizSkip">Skip for now</button>
        <button class="btn btn--primary btn--sm" id="wizNext">${escapeHtml(nextLabel)} ${icon('arrowRight')}</button>
      </div>
    </div>`;

  $('#wizBack').addEventListener('click', () => { if (state.step > 0) goTo(state.step - 1); });
  $('#wizSkip').addEventListener('click', () => advance());
  $('#wizNext').addEventListener('click', async () => {
    const handler = panel._onNext;
    if (handler) {
      const result = await handler();
      if (result === false) return;
    }
    advance();
  });
  return panel;
}

function advance() {
  if (state.step < STEPS.length - 1) goTo(state.step + 1);
}

function profilePayload(overrides = {}) {
  const p = state.profile || {};
  return {
    full_name: state.user.full_name,
    date_of_birth: state.user.date_of_birth || null,
    professional_headline: p.professional_headline || null,
    about_me: p.about_me || null,
    career_summary: p.career_summary || null,
    country: p.country || null,
    city: p.city || null,
    phone: p.phone || null,
    preferred_job_role: p.preferred_job_role || null,
    preferred_industry: p.preferred_industry || null,
    preferred_location: p.preferred_location || null,
    work_preference: p.work_preference || 'any',
    experience_level: p.experience_level || 'student',
    financial_need: p.financial_need || 'not_provided',
    profile_visibility: p.profile_visibility || 'private',
    ...overrides
  };
}

/* --- Step 1: Personal ----------------------------------------------------- */
async function renderPersonal() {
  const p = state.profile;
  const panel = shell({
    title: 'Tell us who you are',
    lead: 'This information forms the introduction of your portfolio and is used across every analysis.',
    body: `
      <div class="photo-upload mb-3">
        <div class="preview" id="photoPreview">
          ${p.profile_photo ? `<img src="/api/uploads/${escapeHtml(p.profile_photo)}" alt="Profile photo">` : escapeHtml((state.user.full_name || '?').slice(0, 1))}
        </div>
        <div>
          <label class="btn btn--ghost btn--sm" for="photoInput">${icon('upload')} Upload photo</label>
          <input id="photoInput" type="file" accept="image/png,image/jpeg,image/webp" hidden>
          <p class="tiny muted" style="margin:6px 0 0">JPG, PNG or WebP · up to 5MB. Stored privately.</p>
        </div>
      </div>
      <div class="form-grid">
        <div class="field span-2">
          <label>Full name *</label>
          <input class="input" id="pFullName" value="${escapeHtml(state.user.full_name)}" required>
        </div>
        <div class="field span-2">
          <label>Professional headline</label>
          <input class="input" id="pHeadline" value="${escapeHtml(p.professional_headline || '')}" placeholder="e.g. Frontend developer & CS student">
        </div>
        <div class="field">
          <label>Country</label>
          <input class="input" id="pCountry" value="${escapeHtml(p.country || '')}" placeholder="Pakistan">
        </div>
        <div class="field">
          <label>City</label>
          <input class="input" id="pCity" value="${escapeHtml(p.city || '')}" placeholder="Mianwali">
        </div>
        <div class="field">
          <label>Phone (optional, never public by default)</label>
          <input class="input" id="pPhone" value="${escapeHtml(p.phone || '')}" placeholder="+92 ...">
        </div>
        <div class="field">
          <label>Preferred job role</label>
          <input class="input" id="pRole" value="${escapeHtml(p.preferred_job_role || '')}" placeholder="Frontend Developer">
        </div>
        <div class="field span-2">
          <label>About me</label>
          <textarea class="textarea" id="pAbout" placeholder="A short introduction in your own words...">${escapeHtml(p.about_me || '')}</textarea>
        </div>
        <div class="field span-2">
          <label>Career summary</label>
          <textarea class="textarea" id="pSummary" rows="3" placeholder="Your current stage and what you are working toward...">${escapeHtml(p.career_summary || '')}</textarea>
        </div>
      </div>`
  });

  panel._onNext = async () => {
    const fullName = $('#pFullName').value.trim();
    if (fullName.length < 2) { toast('Please enter your full name.', 'error'); return false; }
    const button = $('#wizNext');
    button.classList.add('is-loading');
    try {
      const saved = await api.put('/api/profile', profilePayload({
        full_name: fullName,
        professional_headline: $('#pHeadline').value.trim() || null,
        country: $('#pCountry').value.trim() || null,
        city: $('#pCity').value.trim() || null,
        phone: $('#pPhone').value.trim() || null,
        preferred_job_role: $('#pRole').value.trim() || null,
        about_me: $('#pAbout').value.trim() || null,
        career_summary: $('#pSummary').value.trim() || null
      }));
      state.user = saved.user;
      state.profile = saved.profile;
      toast('Personal information saved.', 'success');
      return true;
    } catch (error) {
      toast(error.message, 'error');
      return false;
    } finally {
      button.classList.remove('is-loading');
    }
  };

  $('#photoInput').addEventListener('change', async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    const form = new FormData();
    form.append('photo', file);
    try {
      const result = await api.upload('/api/profile/photo', form);
      state.profile.profile_photo = result.path;
      $('#photoPreview').innerHTML = `<img src="${result.url}" alt="Profile photo">`;
      toast('Photo uploaded.', 'success');
    } catch (error) {
      toast(error.message, 'error');
    }
  });
}

/* --- Step 2: Goals -------------------------------------------------------- */
async function renderGoals() {
  const p = state.profile;
  const selected = new Set(state.goals.map((g) => g.goal_type));
  if (!selected.size) selected.add('job');
  const goalOptions = [
    ['job', 'Job'], ['internship', 'Internship'], ['scholarship', 'Scholarship'],
    ['freelance', 'Freelance work'], ['education', 'Further education'], ['skill_development', 'Skill development']
  ];

  const panel = shell({
    title: 'What are you working toward?',
    lead: 'Your goal decides which requirements the analysis compares you against.',
    body: `
      <fieldset>
        <legend>I am looking for (select all that apply)</legend>
        <div class="grid-3" id="goalOptions">
          ${goalOptions.map(([value, label]) => `
            <label class="checkbox"><input type="checkbox" name="goal_type" value="${value}" ${selected.has(value) ? 'checked' : ''}> <span>${label}</span></label>
          `).join('')}
        </div>
      </fieldset>
      <div class="form-grid">
        <div class="field span-2">
          <label>Primary target role</label>
          <select class="select" id="gRole">
            <option value="">Select a target role</option>
            ${state.careerRoles.map((role) => `<option value="${escapeHtml(role.key)}" ${(state.goals[0]?.target_role_key === role.key || p.preferred_job_role === role.name) ? 'selected' : ''}>${escapeHtml(role.name)} — ${escapeHtml(role.category)}</option>`).join('')}
          </select>
          <span class="hint">This drives portfolio compatibility and skill-gap analysis.</span>
        </div>
        <div class="field">
          <label>Preferred industry</label>
          <input class="input" id="gIndustry" value="${escapeHtml(p.preferred_industry || '')}" placeholder="Software & Technology">
        </div>
        <div class="field">
          <label>Preferred location</label>
          <input class="input" id="gLocation" value="${escapeHtml(p.preferred_location || '')}" placeholder="Lahore">
        </div>
        <div class="field">
          <label>Work preference</label>
          <select class="select" id="gWork">
            <option value="any" ${p.work_preference === 'any' ? 'selected' : ''}>Any</option>
            <option value="remote" ${p.work_preference === 'remote' ? 'selected' : ''}>Remote</option>
            <option value="hybrid" ${p.work_preference === 'hybrid' ? 'selected' : ''}>Hybrid</option>
            <option value="onsite" ${p.work_preference === 'onsite' ? 'selected' : ''}>On-site</option>
          </select>
        </div>
        <div class="field">
          <label>Experience level</label>
          <select class="select" id="gLevel">
            ${[['student', 'Student'], ['entry', 'Entry level'], ['junior', 'Junior'], ['mid', 'Mid level'], ['senior', 'Senior']].map(([v, l]) => `<option value="${v}" ${p.experience_level === v ? 'selected' : ''}>${l}</option>`).join('')}
          </select>
        </div>
        <div class="field span-2">
          <label>Career objectives</label>
          <textarea class="textarea" id="gObjectives" rows="3" placeholder="What would success look like in the next 12 months?">${escapeHtml(state.goals[0]?.description || '')}</textarea>
        </div>
      </div>`
  });

  panel._onNext = async () => {
    const types = $$('#goalOptions input:checked').map((i) => i.value);
    if (!types.length) { toast('Select at least one goal.', 'error'); return false; }
    const button = $('#wizNext');
    button.classList.add('is-loading');
    try {
      const roleKey = $('#gRole').value || null;
      const roleName = state.careerRoles.find((r) => r.key === roleKey)?.name || null;
      await api.put('/api/profile', profilePayload({
        preferred_job_role: roleName || p.preferred_job_role || null,
        preferred_industry: $('#gIndustry').value.trim() || null,
        preferred_location: $('#gLocation').value.trim() || null,
        work_preference: $('#gWork').value,
        experience_level: $('#gLevel').value
      }));

      const objective = $('#gObjectives').value.trim() || null;
      const existing = state.goals.slice();
      for (const type of types) {
        const match = existing.find((g) => g.goal_type === type);
        const payload = {
          goal_type: type,
          goal_title: type === 'job' && roleName ? roleName : titleCase(type),
          target_role_key: type === 'job' || type === 'internship' ? roleKey : roleKey,
          description: objective,
          priority: type === 'job' ? 1 : 2
        };
        if (match) await api.put(`/api/profile/goals/${match.id}`, payload);
        else await api.post('/api/profile/goals', payload);
      }
      for (const goal of existing) {
        if (!types.includes(goal.goal_type)) await api.del(`/api/profile/goals/${goal.id}`);
      }
      const refreshed = await api.get('/api/profile');
      state.goals = refreshed.goals;
      state.profile = refreshed.profile;
      toast('Career goals saved.', 'success');
      return true;
    } catch (error) {
      toast(error.message, 'error');
      return false;
    } finally {
      button.classList.remove('is-loading');
    }
  };
}

/* --- Generic library step ------------------------------------------------- */
const LIBRARY_CONFIG = {
  education: {
    endpoint: '/api/education',
    singular: 'education record',
    addLabel: 'Add education',
    fields: [
      { name: 'institution', label: 'Institution', required: true, placeholder: 'University of Mianwali' },
      { name: 'degree', label: 'Degree', required: true, placeholder: 'BS Computer Science' },
      { name: 'field_of_study', label: 'Field of study', placeholder: 'Computer Science' },
      { name: 'degree_level', label: 'Degree level', type: 'select', options: SELECT.degree },
      { name: 'start_date', label: 'Start date', type: 'date' },
      { name: 'end_date', label: 'End date', type: 'date' },
      { name: 'education_status', label: 'Status', type: 'select', options: SELECT.status },
      { name: 'gpa', label: 'GPA / CGPA', type: 'number', step: '0.01', min: 0 },
      { name: 'grading_scale', label: 'Grading scale', type: 'number', step: '0.01', min: 1, placeholder: '4.00' },
      { name: 'academic_description', label: 'Description', type: 'textarea', span: 2, placeholder: 'Relevant coursework, projects or achievements.' }
    ],
    primary: (item) => item.institution,
    secondary: (item) => [item.degree, item.field_of_study, item.education_status, item.gpa ? `GPA ${item.gpa}/${item.grading_scale}` : null].filter(Boolean).join(' · ')
  },
  skills: {
    endpoint: '/api/skills',
    singular: 'skill',
    addLabel: 'Add skill',
    fields: [
      { name: 'skill_name', label: 'Skill name', required: true, placeholder: 'React' },
      { name: 'skill_category', label: 'Category', placeholder: 'Frontend' },
      { name: 'proficiency_level', label: 'Proficiency', type: 'select', options: SELECT.level },
      { name: 'experience_months', label: 'Experience (months)', type: 'number', min: 0, placeholder: '12' },
      { name: 'last_used', label: 'Last used', type: 'date' },
      { name: 'description', label: 'How you have used it', type: 'textarea', span: 2, placeholder: 'Projects, coursework or work where you applied this skill.' }
    ],
    primary: (item) => item.skill_name,
    secondary: (item) => [titleCase(item.proficiency_level), item.skill_category, item.experience_months ? `${item.experience_months} months` : null].filter(Boolean).join(' · '),
    note: 'A skill is a claim until evidence supports it. Link evidence from your Evidence Library.'
  },
  projects: {
    endpoint: '/api/projects',
    singular: 'project',
    addLabel: 'Add project',
    fields: [
      { name: 'project_name', label: 'Project name', required: true, placeholder: 'Campus Event Portal' },
      { name: 'project_category', label: 'Category', placeholder: 'Web application' },
      { name: 'project_role', label: 'Your role', placeholder: 'Full-stack developer' },
      { name: 'technologies', label: 'Technologies', placeholder: 'HTML, CSS, JavaScript, MySQL' },
      { name: 'start_date', label: 'Start date', type: 'date' },
      { name: 'end_date', label: 'Completion date', type: 'date' },
      { name: 'project_url', label: 'Project URL', type: 'url', placeholder: 'https://' },
      { name: 'github_url', label: 'GitHub URL', type: 'url', placeholder: 'https://github.com/...' },
      { name: 'live_demo_url', label: 'Live demo URL', type: 'url', placeholder: 'https://' },
      { name: 'description', label: 'Description', type: 'textarea', span: 2, placeholder: 'What it does, who it is for and what you built.' }
    ],
    primary: (item) => item.project_name,
    secondary: (item) => [item.project_role, item.technologies].filter(Boolean).join(' · ')
  },
  certificates: {
    endpoint: '/api/certificates',
    singular: 'certificate',
    addLabel: 'Add certificate',
    fields: [
      { name: 'certificate_name', label: 'Certificate name', required: true, placeholder: 'Responsive Web Design' },
      { name: 'issuing_organization', label: 'Issuing organization', required: true, placeholder: 'freeCodeCamp' },
      { name: 'issue_date', label: 'Issue date', type: 'date' },
      { name: 'expiration_date', label: 'Expiration date', type: 'date' },
      { name: 'credential_id', label: 'Credential ID', placeholder: 'Optional' },
      { name: 'credential_url', label: 'Credential URL', type: 'url', placeholder: 'https://' }
    ],
    primary: (item) => item.certificate_name,
    secondary: (item) => [item.issuing_organization, item.issue_date ? formatDate(item.issue_date) : null].filter(Boolean).join(' · ')
  },
  experience: {
    endpoint: '/api/experience',
    singular: 'role',
    addLabel: 'Add experience',
    fields: [
      { name: 'organization', label: 'Organization', required: true, placeholder: 'Company or organisation' },
      { name: 'job_title', label: 'Job title', required: true, placeholder: 'Frontend Intern' },
      { name: 'employment_type', label: 'Employment type', type: 'select', options: SELECT.employment },
      { name: 'location', label: 'Location', placeholder: 'Lahore, Pakistan' },
      { name: 'start_date', label: 'Start date', type: 'date' },
      { name: 'end_date', label: 'End date', type: 'date' },
      { name: 'responsibilities', label: 'Responsibilities', type: 'textarea', span: 2 },
      { name: 'achievements', label: 'Achievements', type: 'textarea', span: 2 },
      { name: 'skills_used', label: 'Skills used', span: 2, placeholder: 'HTML, CSS, JavaScript, Git' }
    ],
    primary: (item) => `${item.job_title} — ${item.organization}`,
    secondary: (item) => [titleCase(item.employment_type), item.start_date ? `${formatDate(item.start_date)} – ${item.end_date ? formatDate(item.end_date) : 'Present'}` : null].filter(Boolean).join(' · '),
    note: 'No professional experience yet? You can skip this step and add it later.'
  },
  achievements: {
    endpoint: '/api/achievements',
    singular: 'achievement',
    addLabel: 'Add achievement',
    fields: [
      { name: 'achievement_title', label: 'Title', required: true, placeholder: 'Second place — University Hackathon' },
      { name: 'category', label: 'Category', type: 'select', options: SELECT.achievement },
      { name: 'achievement_date', label: 'Date', type: 'date' },
      { name: 'evidence_url', label: 'Evidence URL', type: 'url', placeholder: 'https://' },
      { name: 'description', label: 'Description', type: 'textarea', span: 2 }
    ],
    primary: (item) => item.achievement_title,
    secondary: (item) => [titleCase(item.category), item.achievement_date ? formatDate(item.achievement_date) : null].filter(Boolean).join(' · ')
  },
  links: {
    endpoint: '/api/professional-links',
    singular: 'link',
    addLabel: 'Add link',
    fields: [
      { name: 'platform', label: 'Platform', type: 'select', options: SELECT.platform },
      { name: 'profile_url', label: 'Profile URL', type: 'url', required: true, placeholder: 'https://' }
    ],
    primary: (item) => titleCase(item.platform),
    secondary: (item) => item.profile_url,
    note: 'Links are stored as user-provided references. A URL on its own is not an independent verification.'
  }
};

async function fetchList(key) {
  const config = LIBRARY_CONFIG[key];
  const data = await api.get(config.endpoint);
  state.lists[key] = data.items || [];
  return state.lists[key];
}

function libraryFormHtml(config) {
  return `<div class="card mb-3" style="background:rgba(8,13,24,.35)">
    <div class="row row--between mb-2">
      <h3 class="card-title" style="margin:0" id="libFormTitle">${config.addLabel}</h3>
      <button class="btn btn--quiet btn--xs hidden" id="libCancelEdit" type="button">Cancel edit</button>
    </div>
    ${formHtml(config.fields)}
    <div class="form-actions">
      <button class="btn btn--primary btn--sm" id="libSubmit" type="button">${icon('plus')} ${config.addLabel}</button>
    </div>
  </div>`;
}

async function renderLibraryStep(key) {
  const config = LIBRARY_CONFIG[key];
  const items = await fetchList(key);
  const panel = shell({
    title: STEPS[state.step].name,
    lead: config.note || `Add your ${config.singular}s. You can add more later from the dashboard.`,
    body: `${libraryFormHtml(config)}
      <div id="libList">${renderLibraryList(key, items)}</div>`
  });

  let editingId = null;

  const form = panel.querySelector('.sp-form');
  const submitBtn = $('#libSubmit');
  const titleEl = $('#libFormTitle');
  const cancelBtn = $('#libCancelEdit');

  function collect() {
    const data = {};
    for (const field of config.fields) {
      const input = form.elements[field.name];
      if (!input) continue;
      data[field.name] = input.type === 'number' ? (input.value === '' ? null : Number(input.value)) : input.value.trim();
    }
    return data;
  }

  function resetForm() {
    editingId = null;
    form.reset();
    titleEl.textContent = config.addLabel;
    submitBtn.innerHTML = `${icon('plus')} ${config.addLabel}`;
    cancelBtn.classList.add('hidden');
    panel.querySelectorAll('.error-text').forEach((e) => { e.textContent = ''; });
  }

  submitBtn.addEventListener('click', async () => {
    if (!form.reportValidity()) return;
    const data = collect();
    submitBtn.classList.add('is-loading');
    try {
      if (editingId) await api.put(`${config.endpoint}/${editingId}`, data);
      else await api.post(config.endpoint, data);
      toast(`${titleCase(config.singular)} ${editingId ? 'updated' : 'added'}.`, 'success');
      resetForm();
      const refreshed = await fetchList(key);
      $('#libList').innerHTML = renderLibraryList(key, refreshed);
      bindList();
    } catch (error) {
      toast(error.message, 'error');
      if (error.fields) {
        for (const [name, message] of Object.entries(error.fields)) {
          const el = form.querySelector(`[data-error-for="${name}"]`);
          if (el) el.textContent = message;
        }
      }
    } finally {
      submitBtn.classList.remove('is-loading');
    }
  });

  cancelBtn.addEventListener('click', resetForm);

  function bindList() {
    panel.querySelectorAll('[data-edit]').forEach((button) => {
      button.addEventListener('click', () => {
        const item = state.lists[key].find((i) => i.id === Number(button.dataset.edit));
        if (!item) return;
        editingId = item.id;
        for (const field of config.fields) {
          const input = form.elements[field.name];
          if (!input) continue;
          input.value = item[field.name] ?? '';
        }
        titleEl.textContent = `Edit ${config.singular}`;
        submitBtn.innerHTML = `${icon('check')} Update`;
        cancelBtn.classList.remove('hidden');
        form.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    });
    panel.querySelectorAll('[data-delete]').forEach((button) => {
      button.addEventListener('click', async () => {
        const id = Number(button.dataset.delete);
        const ok = await confirmDialog({
          title: `Delete this ${config.singular}?`,
          message: 'This removes the record from your profile and portfolio.',
          confirmLabel: 'Delete'
        });
        if (!ok) return;
        try {
          await api.del(`${config.endpoint}/${id}`);
          toast(`${titleCase(config.singular)} deleted.`, 'success');
          const refreshed = await fetchList(key);
          $('#libList').innerHTML = renderLibraryList(key, refreshed);
          bindList();
        } catch (error) {
          toast(error.message, 'error');
        }
      });
    });
  }
  bindList();
}

function renderLibraryList(key, items) {
  const config = LIBRARY_CONFIG[key];
  if (!items.length) {
    return emptyState({
      title: `No ${config.singular}s yet`,
      message: `Use the form above to add your first ${config.singular}.`,
      iconName: 'plus'
    });
  }
  return `<div class="record-list">${items.map((item) => `
    <div class="record-item">
      <div>
        <h4>${escapeHtml(config.primary(item) || 'Untitled')}</h4>
        <p>${escapeHtml(config.secondary(item) || '')}</p>
      </div>
      <div class="record-actions">
        <button class="icon-btn" data-edit="${item.id}" aria-label="Edit">${icon('edit')}</button>
        <button class="icon-btn icon-btn--danger" data-delete="${item.id}" aria-label="Delete">${icon('trash')}</button>
      </div>
    </div>`).join('')}</div>`;
}

/* --- Step 10: Review ------------------------------------------------------ */
async function renderReview() {
  const [summary, portfolio] = await Promise.all([
    api.get('/api/profile/completion'),
    api.get('/api/portfolio').catch(() => ({ portfolio: null }))
  ]);
  state.portfolio = portfolio.portfolio;

  const panel = shell({
    title: 'Review your profile',
    lead: 'Check everything before finishing. You can edit any section from your dashboard.',
    nextLabel: 'Complete setup',
    body: `
      <div class="score-row mb-3">
        <div class="ring" style="--value:${summary.score}"><div style="text-align:center"><span>${summary.score}</span><small>complete</small></div></div>
        <div class="meta">
          <strong>${summary.earned} of ${summary.max} completeness points</strong>
          <p class="small muted" style="margin:4px 0 0">${summary.sections.filter((s) => s.percent >= 70).length} of ${summary.sections.length} sections are in good shape.</p>
        </div>
      </div>
      <div class="bar-list mb-3">
        ${summary.sections.map((section) => `
          <div class="bar-item">
            <div class="top"><span>${escapeHtml(section.label)}</span><span>${section.percent}%</span></div>
            <div class="progress ${section.percent < 50 ? 'progress--warning' : ''}"><span style="width:${section.percent}%"></span></div>
          </div>`).join('')}
      </div>
      <div class="notice notice--info mb-3">
        ${icon('info')}
        <span>Your portfolio can stay private while you finish it. Publishing requires at least one skill and can be undone at any time.</span>
      </div>
      <div class="row" style="gap:10px;flex-wrap:wrap">
        <a class="btn btn--ghost btn--sm" href="/dashboard#/portfolio">${icon('portfolio')} Preview portfolio</a>
        <button class="btn btn--ghost btn--sm" id="downloadPdf" ${state.portfolio ? '' : 'disabled'}>${icon('download')} Download PDF</button>
      </div>`
  });

  $('#downloadPdf')?.addEventListener('click', async () => {
    if (!state.portfolio) return;
    try {
      const { downloadFile } = await import('./api.js');
      await downloadFile(`/api/portfolio/${state.portfolio.id}/pdf`, 'portfolio.pdf');
    } catch (error) {
      toast(error.message, 'error');
    }
  });

  panel._onNext = async () => {
    const button = $('#wizNext');
    button.classList.add('is-loading');
    try {
      await api.put('/api/profile/onboarding', { step: 10, completed: true });
      if (!state.portfolio) {
        await api.post('/api/portfolio', {
          portfolio_title: `${state.user.full_name} — Portfolio`,
          template_name: 'modern',
          accent_color: '#3B82F6',
          hero_tagline: state.profile.professional_headline || '',
          about_section: state.profile.about_me || '',
          visibility: 'private',
          show_email: false,
          show_phone: false,
          slug: state.user.full_name
        });
      }
      toast('Profile setup complete. Welcome to SkillProof.', 'success');
      setTimeout(() => { location.href = '/dashboard'; }, 600);
      return false;
    } catch (error) {
      toast(error.message, 'error');
      return false;
    } finally {
      button.classList.remove('is-loading');
    }
  };
}

/* --- Router --------------------------------------------------------------- */
async function renderStep() {
  try {
    const key = STEPS[state.step].key;
    if (key === 'personal') await renderPersonal();
    else if (key === 'goals') await renderGoals();
    else if (key === 'review') await renderReview();
    else await renderLibraryStep(key);
  } catch (error) {
    if (error.status === 401) return;
    $('#wizardPanel').innerHTML = `<div class="notice notice--danger">${icon('alert')} <span>${escapeHtml(error.message)}</span></div>
      <button class="btn btn--ghost btn--sm mt-2" onclick="location.reload()">Retry</button>`;
  }
}

bootstrap();
