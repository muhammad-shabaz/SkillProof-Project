/* Administrator console — opportunity management, verification, users, audit. */

import { api } from './api.js';
import {
  $, $$, icon, escapeHtml, toast, openFormModal, confirmDialog,
  formatDate, timeAgo, titleCase, statusBadge, money, initials
} from './ui.js';

const state = { user: null, route: 'dashboard' };

const JOB_FIELDS = [
  { name: 'title', label: 'Job title', required: true, span: 2 },
  { name: 'company_name', label: 'Company', required: true, span: 2 },
  { name: 'description', label: 'Description', type: 'textarea', required: true, span: 2 },
  { name: 'location', label: 'Location' },
  { name: 'target_role_key', label: 'Target role key', placeholder: 'frontend-developer' },
  { name: 'work_type', label: 'Work type', type: 'select', options: ['remote', 'onsite', 'hybrid', 'any'] },
  { name: 'employment_type', label: 'Employment type', type: 'select', options: ['full_time', 'part_time', 'internship', 'freelance', 'graduate'] },
  { name: 'experience_level', label: 'Experience level', type: 'select', options: ['entry', 'junior', 'mid', 'senior'] },
  { name: 'min_experience_months', label: 'Minimum experience (months)', type: 'number', min: 0 },
  { name: 'min_education', label: 'Minimum education', type: 'select', options: ['none', 'high_school', 'undergraduate', 'masters', 'phd'] },
  { name: 'education_requirements', label: 'Education requirements', type: 'textarea', span: 2 },
  { name: 'experience_requirements', label: 'Experience requirements', type: 'textarea', span: 2 },
  { name: 'salary_min', label: 'Salary minimum', type: 'number', min: 0 },
  { name: 'salary_max', label: 'Salary maximum', type: 'number', min: 0 },
  { name: 'salary_currency', label: 'Currency', placeholder: 'PKR' },
  { name: 'application_url', label: 'Application URL', type: 'url' },
  { name: 'source_name', label: 'Source name' },
  { name: 'source_url', label: 'Source URL', type: 'url' },
  { name: 'date_posted', label: 'Date posted', type: 'date' },
  { name: 'deadline', label: 'Deadline', type: 'date' },
  { name: 'verification_status', label: 'Verification status', type: 'select', options: ['unverified', 'verified', 'needs_recheck', 'expired'] },
  { name: 'status', label: 'Status', type: 'select', options: ['open', 'closed', 'expired'] },
  { name: 'skills', label: 'Required skills (one per line: skill | required|preferred | mandatory|optional | level)', type: 'textarea', span: 2, placeholder: 'React | required | mandatory | intermediate\nGit/GitHub | preferred | optional | intermediate' }
];

const SCHOLARSHIP_FIELDS = [
  { name: 'scholarship_name', label: 'Scholarship name', required: true, span: 2 },
  { name: 'provider', label: 'Provider', required: true, span: 2 },
  { name: 'description', label: 'Description', type: 'textarea', required: true, span: 2 },
  { name: 'scholarship_type', label: 'Type', type: 'select', options: ['merit', 'need', 'research', 'general'] },
  { name: 'country', label: 'Country' },
  { name: 'institution', label: 'Institution' },
  { name: 'degree_level', label: 'Degree level', type: 'select', options: ['undergraduate', 'masters', 'phd', 'any'] },
  { name: 'eligible_nationalities', label: 'Eligible nationalities', span: 2, placeholder: 'Pakistan, India, or Any' },
  { name: 'eligible_countries', label: 'Eligible countries', span: 2 },
  { name: 'eligible_fields', label: 'Eligible fields', span: 2, placeholder: 'Computer Science, Any' },
  { name: 'min_gpa', label: 'Minimum GPA', type: 'number', step: '0.01', min: 0 },
  { name: 'gpa_scale', label: 'GPA scale', type: 'number', step: '0.01', min: 1 },
  { name: 'min_age', label: 'Minimum age', type: 'number', min: 0 },
  { name: 'max_age', label: 'Maximum age', type: 'number', min: 0 },
  { name: 'financial_need_required', label: 'Financial need required', type: 'checkbox', span: 2 },
  { name: 'funding_type', label: 'Funding type', type: 'select', options: ['fully_funded', 'partially_funded', 'tuition', 'stipend'] },
  { name: 'funding_amount', label: 'Funding amount', type: 'number', min: 0 },
  { name: 'funding_currency', label: 'Funding currency' },
  { name: 'funding_coverage', label: 'Funding coverage', span: 2 },
  { name: 'required_documents', label: 'Required documents', type: 'textarea', span: 2 },
  { name: 'opening_date', label: 'Opening date', type: 'date' },
  { name: 'deadline', label: 'Deadline', type: 'date' },
  { name: 'official_url', label: 'Official URL', type: 'url' },
  { name: 'source_url', label: 'Source URL', type: 'url' },
  { name: 'verification_status', label: 'Verification status', type: 'select', options: ['unverified', 'verified', 'needs_recheck', 'expired'] },
  { name: 'status', label: 'Status', type: 'select', options: ['open', 'closed', 'expired', 'upcoming'] }
];

function pageHeader(title, subtitle, actions = '') {
  return `<div class="page-header"><div><h1>${escapeHtml(title)}</h1><p>${escapeHtml(subtitle)}</p></div>
    ${actions ? `<div class="page-actions">${actions}</div>` : ''}</div>`;
}

function parseSkills(text) {
  return String(text || '').split('\n').map((line) => line.trim()).filter(Boolean).map((line) => {
    const [name, requirement, mandatory, level] = line.split('|').map((p) => p.trim());
    return {
      skill_name: name,
      requirement_type: requirement === 'preferred' ? 'preferred' : 'required',
      is_mandatory: mandatory === 'mandatory',
      min_proficiency: ['beginner', 'intermediate', 'advanced', 'expert'].includes(level) ? level : 'intermediate'
    };
  }).filter((s) => s.skill_name).slice(0, 30);
}

function skillsToText(skills = []) {
  return skills.map((s) => `${s.skill_name} | ${s.requirement_type} | ${s.is_mandatory ? 'mandatory' : 'optional'} | ${s.min_proficiency}`).join('\n');
}

function normalizeJobPayload(form) {
  const payload = { ...form };
  payload.skills = parseSkills(form.skills);
  ['min_experience_months'].forEach((k) => { payload[k] = Number(payload[k]) || 0; });
  ['salary_min', 'salary_max'].forEach((k) => { payload[k] = payload[k] === '' || payload[k] == null ? null : Number(payload[k]); });
  return payload;
}

function normalizeScholarshipPayload(form) {
  const payload = { ...form };
  payload.financial_need_required = Boolean(form.financial_need_required);
  ['min_gpa', 'gpa_scale', 'min_age', 'max_age', 'funding_amount'].forEach((k) => {
    payload[k] = payload[k] === '' || payload[k] == null ? null : Number(payload[k]);
  });
  return payload;
}

/* --- Dashboard ------------------------------------------------------------ */
async function renderDashboard() {
  const data = await api.get('/api/admin/dashboard');
  const c = data.counts;
  $('#adminContent').innerHTML = `
    ${pageHeader('Platform overview', 'Live counts from the database — no synthetic statistics.', `<a class="btn btn--primary btn--sm" href="#/jobs">${icon('plus')} Add job</a>`)}
    <div class="grid-4 mb-3">
      ${stat('Total users', c.users)}${stat('Students', c.students)}${stat('Job seekers', c.jobSeekers)}${stat('Published portfolios', c.publishedPortfolios)}
    </div>
    <div class="grid-4 mb-3">
      ${stat('Jobs', c.jobs)}${stat('Scholarships', c.scholarships)}${stat('Saved opportunities', c.savedOpportunities)}${stat('Applications tracked', c.applications)}
    </div>
    ${c.pendingVerification ? `<div class="notice notice--warning mb-3">${icon('alert')}<span>${c.pendingVerification} opportunit${c.pendingVerification === 1 ? 'y needs' : 'ies need'} review. <a href="#/verification">Open verification queue</a>.</span></div>` : ''}
    <div class="panel">
      <div class="panel-head"><div><h3>Recent administrative actions</h3><p>Every verification and account change is recorded</p></div><a class="link" href="#/audit">Full audit log →</a></div>
      ${data.recentAudit.length ? data.recentAudit.map((row) => `<div class="activity-item">
        <span class="dot"></span>
        <div><p><strong>${escapeHtml(row.action)}</strong> · ${escapeHtml(row.entity_type)} #${row.entity_id || '—'}</p>
        <span>${escapeHtml(row.admin_name)} · ${timeAgo(row.created_at)}</span></div>
      </div>`).join('') : '<p class="small muted">No administrative actions recorded yet.</p>'}
    </div>`;
}

function stat(label, value) {
  return `<div class="stat-card"><div class="label">${escapeHtml(label)}</div><div class="value">${value}</div></div>`;
}

/* --- Users ---------------------------------------------------------------- */
async function renderUsers() {
  const data = await api.get('/api/admin/users');
  $('#adminContent').innerHTML = `
    ${pageHeader('User management', `${data.pagination.total} registered account${data.pagination.total === 1 ? '' : 's'}.`, `
      <input class="input" id="userSearch" placeholder="Search name or email" style="width:240px;height:38px">
    `)}
    <div class="table-wrap"><table class="table">
      <thead><tr><th>User</th><th>Type</th><th>Skills</th><th>Portfolio</th><th>Status</th><th>Joined</th><th></th></tr></thead>
      <tbody id="userRows">
        ${data.items.map((user) => userRow(user)).join('')}
      </tbody>
    </table></div>`;

  $('#userSearch').addEventListener('input', (event) => {
    const term = event.target.value.toLowerCase();
    $$('#userRows tr').forEach((row) => {
      row.style.display = row.textContent.toLowerCase().includes(term) ? '' : 'none';
    });
  });

  $$('[data-user-status]').forEach((button) => {
    button.addEventListener('click', async () => {
      const id = Number(button.dataset.userStatus);
      const active = button.dataset.active === '1';
      const ok = await confirmDialog({
        title: active ? 'Deactivate this account?' : 'Reactivate this account?',
        message: active ? 'The user will be signed out and unable to sign in.' : 'The user will be able to sign in again.',
        confirmLabel: active ? 'Deactivate' : 'Reactivate',
        danger: active
      });
      if (!ok) return;
      try {
        await api.put(`/api/admin/users/${id}/status`, { is_active: !active });
        toast(active ? 'Account deactivated.' : 'Account reactivated.', 'success');
        renderUsers();
      } catch (error) {
        toast(error.message, 'error');
      }
    });
  });
}

function userRow(user) {
  return `<tr>
    <td><strong>${escapeHtml(user.full_name)}</strong><div class="tiny muted">${escapeHtml(user.email)}${user.role === 'admin' ? ' · administrator' : ''}</div></td>
    <td><span class="badge badge--sm">${escapeHtml(titleCase(user.user_type))}</span></td>
    <td>${user.skill_count}</td>
    <td>${user.published_portfolio ? '<span class="badge badge--success badge--sm">Published</span>' : '<span class="muted tiny">Draft</span>'}</td>
    <td><span class="status-dot ${user.is_active ? 'status-dot--on' : 'status-dot--off'}"><i></i>${user.is_active ? 'Active' : 'Inactive'}</span></td>
    <td class="tiny muted">${formatDate(user.created_at)}</td>
    <td style="text-align:right"><button class="btn ${user.is_active ? 'btn--danger' : 'btn--ghost'} btn--xs" data-user-status="${user.id}" data-active="${user.is_active ? '1' : '0'}">${user.is_active ? 'Deactivate' : 'Reactivate'}</button></td>
  </tr>`;
}

/* --- Jobs ----------------------------------------------------------------- */
async function renderJobs() {
  const data = await api.get('/api/admin/jobs');
  $('#adminContent').innerHTML = `
    ${pageHeader('Job listings', `${data.items.length} record${data.items.length === 1 ? '' : 's'}. Verified records require a source URL, deadline and application URL.`, `<button class="btn btn--primary btn--sm" id="addJob">${icon('plus')} Add job</button>`)}
    <div class="table-wrap"><table class="table">
      <thead><tr><th>Role</th><th>Type</th><th>Deadline</th><th>Verification</th><th>Status</th><th>Demo</th><th></th></tr></thead>
      <tbody>${data.items.map((job) => `<tr>
        <td><strong>${escapeHtml(job.title)}</strong><div class="tiny muted">${escapeHtml(job.company_name)} · ${escapeHtml(job.location || 'No location')}</div></td>
        <td class="tiny">${escapeHtml(titleCase(job.work_type))}<div class="muted">${escapeHtml(titleCase(job.employment_type))}</div></td>
        <td class="tiny">${job.deadline ? formatDate(job.deadline) : '<span class="muted">Not set</span>'}</td>
        <td>${statusBadge(job.verification_status)}<div class="tiny muted">${job.last_verified_at ? timeAgo(job.last_verified_at) : 'Never verified'}</div></td>
        <td>${statusBadge(job.status)}</td>
        <td>${job.is_demo ? '<span class="badge badge--demo badge--sm">Demo</span>' : '<span class="muted tiny">No</span>'}</td>
        <td style="text-align:right;white-space:nowrap">
          ${job.verification_status !== 'verified' ? `<button class="btn btn--ghost btn--xs" data-verify-job="${job.id}">Verify</button>` : ''}
          <button class="icon-btn" data-edit-job="${job.id}" aria-label="Edit">${icon('edit')}</button>
          <button class="icon-btn icon-btn--danger" data-delete-job="${job.id}" aria-label="Delete">${icon('trash')}</button>
        </td>
      </tr>`).join('')}</tbody>
    </table></div>`;

  $('#addJob').addEventListener('click', () => {
    openFormModal({
      title: 'Add job listing',
      subtitle: 'Only publish information you can verify against an official source.',
      fields: JOB_FIELDS,
      wide: true,
      values: { work_type: 'onsite', employment_type: 'full_time', experience_level: 'entry', min_education: 'none', verification_status: 'unverified', status: 'open', min_experience_months: 0 },
      submitLabel: 'Create job',
      onSubmit: async (form) => {
        await api.post('/api/admin/jobs', normalizeJobPayload(form));
        toast('Job created.', 'success');
        renderJobs();
      }
    });
  });

  $$('[data-edit-job]').forEach((button) => {
    button.addEventListener('click', async () => {
      const job = data.items.find((j) => j.id === Number(button.dataset.editJob));
      const detail = await api.get(`/api/jobs/${job.id}`).catch(() => null);
      openFormModal({
        title: 'Edit job listing',
        fields: JOB_FIELDS,
        wide: true,
        values: { ...job, skills: skillsToText(detail?.requirements || []) },
        submitLabel: 'Save changes',
        onSubmit: async (form) => {
          await api.put(`/api/admin/jobs/${job.id}`, normalizeJobPayload(form));
          toast('Job updated.', 'success');
          renderJobs();
        }
      });
    });
  });

  $$('[data-delete-job]').forEach((button) => {
    button.addEventListener('click', async () => {
      const ok = await confirmDialog({ title: 'Delete this job?', message: 'Saved opportunities and tracked applications referencing it will also be removed.', confirmLabel: 'Delete' });
      if (!ok) return;
      await api.del(`/api/admin/jobs/${button.dataset.deleteJob}`);
      toast('Job deleted.', 'success');
      renderJobs();
    });
  });

  $$('[data-verify-job]').forEach((button) => {
    button.addEventListener('click', async () => {
      try {
        await api.post(`/api/admin/opportunities/${button.dataset.verifyJob}/verify`, { type: 'job' });
        toast('Job verified.', 'success');
        renderJobs();
      } catch (error) {
        toast(error.message, 'error');
      }
    });
  });
}

/* --- Scholarships --------------------------------------------------------- */
async function renderScholarships() {
  const data = await api.get('/api/admin/scholarships');
  $('#adminContent').innerHTML = `
    ${pageHeader('Scholarships', `${data.items.length} record${data.items.length === 1 ? '' : 's'}.`, `<button class="btn btn--primary btn--sm" id="addScholarship">${icon('plus')} Add scholarship</button>`)}
    <div class="table-wrap"><table class="table">
      <thead><tr><th>Scholarship</th><th>Level</th><th>Funding</th><th>Deadline</th><th>Verification</th><th>Demo</th><th></th></tr></thead>
      <tbody>${data.items.map((item) => `<tr>
        <td><strong>${escapeHtml(item.scholarship_name)}</strong><div class="tiny muted">${escapeHtml(item.provider)} · ${escapeHtml(item.country || 'No country')}</div></td>
        <td class="tiny">${escapeHtml(titleCase(item.degree_level))}</td>
        <td class="tiny">${escapeHtml(titleCase(item.funding_type))}${item.funding_amount ? `<div class="muted">${money(item.funding_amount, item.funding_currency)}</div>` : ''}</td>
        <td class="tiny">${item.deadline ? formatDate(item.deadline) : '<span class="muted">Not set</span>'}</td>
        <td>${statusBadge(item.verification_status)}</td>
        <td>${item.is_demo ? '<span class="badge badge--demo badge--sm">Demo</span>' : '<span class="muted tiny">No</span>'}</td>
        <td style="text-align:right;white-space:nowrap">
          ${item.verification_status !== 'verified' ? `<button class="btn btn--ghost btn--xs" data-verify-scholarship="${item.id}">Verify</button>` : ''}
          <button class="icon-btn" data-edit-scholarship="${item.id}" aria-label="Edit">${icon('edit')}</button>
          <button class="icon-btn icon-btn--danger" data-delete-scholarship="${item.id}" aria-label="Delete">${icon('trash')}</button>
        </td>
      </tr>`).join('')}</tbody>
    </table></div>`;

  $('#addScholarship').addEventListener('click', () => {
    openFormModal({
      title: 'Add scholarship',
      subtitle: 'Enter the published criteria exactly as the provider states them.',
      fields: SCHOLARSHIP_FIELDS,
      wide: true,
      values: { scholarship_type: 'general', degree_level: 'any', funding_type: 'partially_funded', verification_status: 'unverified', status: 'open' },
      submitLabel: 'Create scholarship',
      onSubmit: async (form) => {
        await api.post('/api/admin/scholarships', normalizeScholarshipPayload(form));
        toast('Scholarship created.', 'success');
        renderScholarships();
      }
    });
  });

  $$('[data-edit-scholarship]').forEach((button) => {
    button.addEventListener('click', () => {
      const item = data.items.find((s) => s.id === Number(button.dataset.editScholarship));
      openFormModal({
        title: 'Edit scholarship',
        fields: SCHOLARSHIP_FIELDS,
        wide: true,
        values: { ...item, financial_need_required: Boolean(item.financial_need_required) },
        submitLabel: 'Save changes',
        onSubmit: async (form) => {
          await api.put(`/api/admin/scholarships/${item.id}`, normalizeScholarshipPayload(form));
          toast('Scholarship updated.', 'success');
          renderScholarships();
        }
      });
    });
  });

  $$('[data-delete-scholarship]').forEach((button) => {
    button.addEventListener('click', async () => {
      const ok = await confirmDialog({ title: 'Delete this scholarship?', message: 'Saved records referencing it will also be removed.', confirmLabel: 'Delete' });
      if (!ok) return;
      await api.del(`/api/admin/scholarships/${button.dataset.deleteScholarship}`);
      toast('Scholarship deleted.', 'success');
      renderScholarships();
    });
  });

  $$('[data-verify-scholarship]').forEach((button) => {
    button.addEventListener('click', async () => {
      try {
        await api.post(`/api/admin/opportunities/${button.dataset.verifyScholarship}/verify`, { type: 'scholarship' });
        toast('Scholarship verified.', 'success');
        renderScholarships();
      } catch (error) {
        toast(error.message, 'error');
      }
    });
  });
}

/* --- Verification --------------------------------------------------------- */
async function renderVerification() {
  const data = await api.get('/api/admin/opportunities/pending-verification');
  const total = data.jobs.length + data.scholarships.length;
  $('#adminContent').innerHTML = `
    ${pageHeader('Verification queue', `${total} record${total === 1 ? '' : 's'} awaiting review. Demo records must be verified with a real source before they leave demo status.`)}
    <div class="notice mb-3">${icon('info')}<span>Verification requires a source URL and deadline. Verifying sets the last-checked timestamp and removes the demo flag.</span></div>
    <div class="grid-2">
      <div class="panel">
        <div class="panel-head"><div><h3>Jobs</h3><p>${data.jobs.length} pending</p></div></div>
        ${data.jobs.length ? data.jobs.map((job) => verificationRow(job)).join('') : '<p class="small muted">No jobs pending verification.</p>'}
      </div>
      <div class="panel">
        <div class="panel-head"><div><h3>Scholarships</h3><p>${data.scholarships.length} pending</p></div></div>
        ${data.scholarships.length ? data.scholarships.map((item) => verificationRow(item)).join('') : '<p class="small muted">No scholarships pending verification.</p>'}
      </div>
    </div>`;

  $$('[data-verify]').forEach((button) => {
    button.addEventListener('click', async () => {
      const [type, id] = button.dataset.verify.split(':');
      try {
        await api.post(`/api/admin/opportunities/${id}/verify`, { type });
        toast('Record verified.', 'success');
        renderVerification();
      } catch (error) {
        toast(error.message, 'error');
      }
    });
  });
}

function verificationRow(item) {
  return `<div class="record-item">
    <div><h4>${escapeHtml(item.name)}</h4>
      <p>${escapeHtml(item.provider || '')} · ${item.deadline ? `Deadline ${formatDate(item.deadline)}` : 'No deadline'}</p>
      <div class="mt-1">${statusBadge(item.verification_status)}</div>
    </div>
    <button class="btn btn--ghost btn--xs" data-verify="${item.type}:${item.id}">${icon('check')} Verify</button>
  </div>`;
}

/* --- Audit ---------------------------------------------------------------- */
async function renderAudit() {
  const data = await api.get('/api/admin/audit-log');
  $('#adminContent').innerHTML = `
    ${pageHeader('Audit log', 'Administrative actions are immutable records of who changed what.')}
    ${data.items.length ? `<div class="table-wrap"><table class="table">
      <thead><tr><th>When</th><th>Administrator</th><th>Action</th><th>Entity</th><th>Details</th></tr></thead>
      <tbody>${data.items.map((row) => `<tr>
        <td class="tiny muted">${formatDate(row.created_at)}<div>${timeAgo(row.created_at)}</div></td>
        <td>${escapeHtml(row.admin_name)}</td>
        <td><code style="font-size:11.5px">${escapeHtml(row.action)}</code></td>
        <td class="tiny">${escapeHtml(row.entity_type)} #${row.entity_id || '—'}</td>
        <td class="tiny muted">${escapeHtml(row.details || '')}</td>
      </tr>`).join('')}</tbody>
    </table></div>` : '<div class="panel"><p class="small muted">No audit entries yet.</p></div>'}`;
}

/* --- Router --------------------------------------------------------------- */
function currentRoute() {
  return (location.hash.replace(/^#\/?/, '').split('?')[0] || 'dashboard');
}

const RENDERERS = {
  dashboard: renderDashboard,
  users: renderUsers,
  jobs: renderJobs,
  scholarships: renderScholarships,
  verification: renderVerification,
  audit: renderAudit
};

async function render() {
  const route = RENDERERS[currentRoute()] ? currentRoute() : 'dashboard';
  state.route = route;
  $$('[data-admin-route]').forEach((link) => link.classList.toggle('is-active', link.dataset.adminRoute === route));
  document.title = `${titleCase(route)} · SkillProof admin`;
  const previous = $('#adminContent');
  previous.replaceWith(previous.cloneNode(false));
  $('#adminContent').innerHTML = '<div class="skeleton" style="height:26px;width:26%;margin-bottom:16px"></div><div class="skeleton" style="height:240px"></div>';
  try {
    await RENDERERS[route]();
  } catch (error) {
    if (error.status === 401 || error.status === 403) {
      location.href = '/dashboard';
      return;
    }
    $('#adminContent').innerHTML = `<div class="notice notice--danger">${icon('alert')}<span>${escapeHtml(error.message)}</span></div>`;
  }
}

async function init() {
  const session = await api.me();
  if (!session?.user) {
    location.href = '/auth.html?next=/admin';
    return;
  }
  if (session.user.role !== 'admin') {
    location.href = '/dashboard';
    return;
  }
  state.user = session.user;
  $('#adminName').textContent = session.user.fullName;
  $('#adminAvatar').textContent = initials(session.user.fullName);
  $('#menuBtn').addEventListener('click', () => {
    $('#sidebar').classList.add('is-open');
    $('#sidebarScrim').classList.add('is-open');
  });
  $('#sidebarScrim').addEventListener('click', () => {
    $('#sidebar').classList.remove('is-open');
    $('#sidebarScrim').classList.remove('is-open');
  });
  $('#logoutBtn').addEventListener('click', () => api.logout());
  window.addEventListener('hashchange', render);
  await render();
}

init();
