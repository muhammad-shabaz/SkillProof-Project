/* SkillProof dashboard — hash-routed workspace bound to the live API. */

import { api, downloadFile } from './api.js';
import {
  $, $$, icon, escapeHtml, toast, showModal, confirmDialog, openFormModal,
  formatDate, timeAgo, titleCase, money, initials, statusBadge, emptyState,
  scoreBadgeClass, monthYear
} from './ui.js';
import { LIBRARY, PROFILE_FIELDS } from './schemas.js';

const state = {
  user: null,
  profile: null,
  goals: [],
  careerRoles: [],
  overview: null,
  gapResult: null,
  charts: [],
  route: 'overview'
};

const NAV = [
  { label: null, items: [['overview', 'Overview', 'grid']] },
  {
    label: 'Profile', items: [
      ['profile', 'My Profile', 'user'],
      ['portfolio', 'My Portfolio', 'portfolio'],
      ['skills', 'Skills', 'zap'],
      ['projects', 'Projects', 'folder'],
      ['certificates', 'Certificates', 'award'],
      ['education', 'Education', 'book'],
      ['experience', 'Experience', 'briefcase'],
      ['evidence', 'Evidence Library', 'paperclip'],
      ['links', 'Professional Links', 'link']
    ]
  },
  {
    label: 'Intelligence', items: [
      ['analysis', 'Portfolio Analysis', 'chart'],
      ['gaps', 'Skill Gap Analysis', 'target'],
      ['roadmap', 'Learning Roadmap', 'map']
    ]
  },
  {
    label: 'Opportunities', items: [
      ['jobs', 'Find Jobs', 'search'],
      ['job-recommendations', 'Job Recommendations', 'sparkles'],
      ['scholarships', 'Find Scholarships', 'award'],
      ['scholarship-recommendations', 'Scholarship Recommendations', 'sparkles'],
      ['saved', 'Saved Opportunities', 'bookmark'],
      ['applications', 'My Applications', 'send']
    ]
  },
  {
    label: 'Portfolio', items: [
      ['templates', 'Portfolio Templates', 'layout'],
      ['export', 'PDF Export', 'download']
    ]
  },
  {
    label: 'Account', items: [
      ['notifications', 'Notifications', 'bell'],
      ['settings', 'Account Settings', 'settings']
    ]
  }
];

const PAGE_META = {
  overview: ['Overview', 'Your evidence-based portfolio at a glance'],
  profile: ['My Profile', 'Personal details, goals and preferences'],
  portfolio: ['My Portfolio', 'Structure, appearance and publishing'],
  skills: ['Skills', 'Claimed skills and their supporting evidence'],
  projects: ['Projects', 'Work you have shipped and can prove'],
  certificates: ['Certificates', 'Training and credentials'],
  education: ['Education', 'Academic history and results'],
  experience: ['Experience', 'Internships, freelance and employment'],
  evidence: ['Evidence Library', 'Files, links and records that support your skills'],
  links: ['Professional Links', 'External profiles you want to reference'],
  analysis: ['Portfolio Analysis', 'Completeness, evidence and goal compatibility'],
  gaps: ['Skill Gap Analysis', 'What your target role requires that you do not yet have'],
  roadmap: ['Learning Roadmap', 'Prioritised tasks generated from your gaps'],
  jobs: ['Find Jobs', 'Browse administrator-managed opportunities'],
  'job-recommendations': ['Job Recommendations', 'Ranked by your evidenced profile'],
  scholarships: ['Find Scholarships', 'Search by level, funding and country'],
  'scholarship-recommendations': ['Scholarship Recommendations', 'Eligibility screened against your profile'],
  saved: ['Saved Opportunities', 'Jobs and scholarships you are watching'],
  applications: ['My Applications', 'Track deadlines and progress'],
  templates: ['Portfolio Templates', 'Choose the presentation that fits you'],
  export: ['PDF Export', 'Generate a portfolio document'],
  notifications: ['Notifications', 'Updates about your portfolio and opportunities'],
  settings: ['Account Settings', 'Password, privacy and session']
};

const COLORS = ['#3b82f6', '#14b8a6', '#8b5cf6', '#f59e0b', '#22c55e', '#ec4899', '#64748b'];

/* --- Boot ----------------------------------------------------------------- */
async function init() {
  const session = await api.me();
  if (!session?.user) {
    location.href = `/auth.html?next=${encodeURIComponent('/dashboard')}`;
    return;
  }
  state.user = session.user;

  const data = await api.get('/api/profile').catch(() => null);
  if (data) {
    state.user = data.user;
    state.profile = data.profile || {};
    state.goals = data.goals || [];
    state.careerRoles = data.careerRoles || [];
  }

  if (state.profile && state.profile.onboarding_completed === 0) {
    location.href = '/onboarding';
    return;
  }

  if (window.Chart) {
    window.Chart.defaults.color = '#94a3b8';
    window.Chart.defaults.font.family = 'Inter, system-ui, sans-serif';
    window.Chart.defaults.font.size = 11;
    window.Chart.defaults.borderColor = 'rgba(148,163,184,0.1)';
  }

  renderSidebar();
  bindGlobalActions();
  window.addEventListener('hashchange', render);
  await render();
  refreshNotifications();
}

function renderSidebar() {
  $('#sidebarNav').innerHTML = NAV.map((group) => `
    ${group.label ? `<div class="sidebar-group"><h5>${group.label}</h5>` : '<div class="sidebar-group">'}
    ${group.items.map(([route, label, iconName]) => `
      <a class="side-link" href="#/${route}" data-route="${route}">${icon(iconName)}<span>${label}</span></a>
    `).join('')}
    </div>`).join('');

  $('#sidebarAvatar').innerHTML = state.profile?.profile_photo
    ? `<img src="/api/uploads/${escapeHtml(state.profile.profile_photo)}" alt="">`
    : escapeHtml(initials(state.user?.full_name));
  $('#sidebarName').textContent = state.user?.full_name || 'Account';
  $('#sidebarRole').textContent = state.user?.user_type === 'job_seeker' ? 'Job seeker' : 'Student';
}

function currentRoute() {
  const hash = location.hash.replace(/^#\/?/, '');
  return (hash.split('?')[0] || 'overview').trim();
}

async function render() {
  const route = currentRoute();
  state.route = route;
  const meta = PAGE_META[route] || PAGE_META.overview;
  $('#pageTitle').innerHTML = `${escapeHtml(meta[0])}<span>${escapeHtml(meta[1])}</span>`;
  document.title = `${meta[0]} · SkillProof`;

  $$('.side-link').forEach((link) => link.classList.toggle('is-active', link.dataset.route === route));
  closeSidebar();
  destroyCharts();

  // Replace the page node so per-page event listeners from the previous route
  // cannot fire twice after navigation.
  const previousPage = $('#pageContent');
  const freshPage = previousPage.cloneNode(false);
  previousPage.replaceWith(freshPage);

  freshPage.innerHTML = `<div class="skeleton" style="height:28px;width:30%;margin-bottom:16px"></div>
    <div class="grid-4" style="margin-bottom:18px">
      ${Array.from({ length: 4 }).map(() => '<div class="skeleton" style="height:100px"></div>').join('')}
    </div><div class="skeleton" style="height:260px"></div>`;

  const renderer = {
    overview: renderOverview,
    profile: renderProfile,
    portfolio: renderPortfolio,
    skills: () => renderLibrary('skills'),
    projects: () => renderLibrary('projects'),
    certificates: () => renderLibrary('certificates'),
    education: () => renderLibrary('education'),
    experience: () => renderLibrary('experience'),
    achievements: () => renderLibrary('achievements'),
    links: () => renderLibrary('links'),
    evidence: renderEvidence,
    analysis: renderAnalysis,
    gaps: renderGaps,
    roadmap: renderRoadmap,
    jobs: renderJobs,
    'job-recommendations': renderJobRecommendations,
    scholarships: renderScholarships,
    'scholarship-recommendations': renderScholarshipRecommendations,
    saved: renderSaved,
    applications: renderApplications,
    templates: renderTemplates,
    export: renderExport,
    notifications: renderNotifications,
    settings: renderSettings
  }[route] || renderOverview;

  try {
    await renderer();
  } catch (error) {
    if (error.status === 401) return;
    $('#pageContent').innerHTML = `<div class="notice notice--danger">${icon('alert')}<span>${escapeHtml(error.message)}</span></div>
      <button class="btn btn--ghost btn--sm mt-2" id="retryPage">Try again</button>`;
    $('#retryPage').addEventListener('click', render);
  }
}

/* --- Helpers -------------------------------------------------------------- */
function header({ title, subtitle = '', actions = '' }) {
  return `<div class="page-header">
    <div><h1>${escapeHtml(title)}</h1>${subtitle ? `<p>${escapeHtml(subtitle)}</p>` : ''}</div>
    ${actions ? `<div class="page-actions">${actions}</div>` : ''}
  </div>`;
}

function statCard({ label, value, foot = '', iconName = 'chart', accent = false }) {
  return `<div class="stat-card ${accent ? 'stat-card--accent' : ''}">
    <div class="label">${icon(iconName)} ${escapeHtml(label)}</div>
    <div class="value">${value}</div>
    ${foot ? `<div class="foot">${foot}</div>` : ''}
  </div>`;
}

function destroyCharts() {
  state.charts.forEach((chart) => { try { chart.destroy(); } catch (_) { /* noop */ } });
  state.charts = [];
}

function makeChart(id, config) {
  const container = document.getElementById(id);
  if (!container || !window.Chart) return;
  let canvas = container.querySelector('canvas');
  if (!canvas) {
    // Chart.js needs a canvas; the markup provides a sized container.
    canvas = document.createElement('canvas');
    container.appendChild(canvas);
  }
  const chart = new window.Chart(canvas, config);
  state.charts.push(chart);
}

function scoreColor(score) {
  if (score >= 70) return '#22c55e';
  if (score >= 45) return '#f59e0b';
  return '#ef4444';
}

function closeSidebar() {
  $('#sidebar').classList.remove('is-open');
  $('#sidebarScrim').classList.remove('is-open');
}

function refreshNotifications() {
  api.get('/api/notifications').then((data) => {
    $('#notifDot').classList.toggle('hidden', !data.unread);
  }).catch(() => {});
}

function setButtonLoading(button, loading) {
  if (!button) return;
  button.classList.toggle('is-loading', loading);
  button.disabled = loading;
}

/* --- Overview ------------------------------------------------------------- */
async function renderOverview() {
  const data = await api.get('/api/dashboard/overview');
  state.overview = data;
  const c = data.counts;
  const s = data.scores;

  const banner = !data.onboarding.completed || !data.onboarding.hasCoreData
    ? `<div class="notice notice--info mb-3">${icon('info')}
        <span><strong>Your profile is not complete yet.</strong> Add your education, skills and at least one project to unlock reliable analysis. <a href="/onboarding">Continue setup</a></span>
      </div>` : '';

  const actions = data.nextActions.length
    ? data.nextActions.map((rec) => `
      <div class="action-item">
        <span class="ico">${icon(rec.category === 'learn_skill' ? 'zap' : rec.category === 'add_evidence' ? 'paperclip' : 'sparkles')}</span>
        <div><h4>${escapeHtml(rec.title)}</h4><p>${escapeHtml(rec.detail)}</p></div>
        <span class="badge ${rec.impact === 'high' ? 'badge--warning' : ''} badge--sm">${escapeHtml(rec.impact)}</span>
      </div>`).join('')
    : `<p class="small muted">No outstanding actions — run a fresh analysis after your next update.</p>`;

  const deadlines = data.deadlines.length
    ? data.deadlines.map((item) => {
      const d = item.deadline ? new Date(`${item.deadline}T00:00:00`) : null;
      return `<div class="deadline-item">
        <div class="deadline-date"><strong>${d ? d.getDate() : '—'}</strong><span>${d ? d.toLocaleDateString('en-GB', { month: 'short' }) : ''}</span></div>
        <div class="meta"><strong>${escapeHtml(item.title || 'Opportunity')}</strong><span>${escapeHtml(item.organization || '')}</span></div>
        <span class="badge ${item.daysLeft <= 7 ? 'badge--warning' : ''} badge--sm">${item.daysLeft} day${item.daysLeft === 1 ? '' : 's'}</span>
      </div>`;
    }).join('')
    : `<p class="small muted">No upcoming deadlines. Saved opportunities and applications with deadlines appear here.</p>`;

  const activity = data.recentActivity.length
    ? data.recentActivity.map((item) => `<div class="activity-item">
        <span class="dot"></span>
        <div><p>${escapeHtml(item.title)}</p><span>${escapeHtml(item.message || '')} · ${timeAgo(item.at)}</span></div>
      </div>`).join('')
    : `<p class="small muted">Activity will appear here as you use the platform.</p>`;

  $('#pageContent').innerHTML = `
    ${header({
      title: `Hello, ${state.user.full_name.split(' ')[0]}`,
      subtitle: data.targetRole ? `Target role: ${data.targetRole.name}` : 'Set a target role to unlock goal-based analysis.',
      actions: `<a class="btn btn--ghost btn--sm" href="#/jobs">${icon('search')} Find jobs</a>
        <button class="btn btn--primary btn--sm" id="runAnalysisBtn">${icon('chart')} Run analysis</button>`
    })}
    ${banner}

    <div class="grid-4 mb-2">
      ${statCard({ label: 'Portfolio score', value: `${s.overall}<small>/100</small>`, foot: 'Completeness 35% · evidence 25%', iconName: 'chart', accent: true })}
      ${statCard({ label: 'Profile completeness', value: `${s.completeness}%`, foot: 'Nine weighted areas', iconName: 'user' })}
      ${statCard({ label: 'Skills with evidence', value: `${s.evidence}%`, foot: `${c.skills} skill${c.skills === 1 ? '' : 's'} total`, iconName: 'zap' })}
      ${statCard({ label: 'Career goal match', value: `${s.goalMatch}%`, foot: data.targetRole ? data.targetRole.name : 'No target role set', iconName: 'target' })}
    </div>

    <div class="grid-4 mb-3">
      ${statCard({ label: 'Job matches', value: data.jobMatches.total, foot: `${data.jobMatches.eligible} meet all mandatory requirements`, iconName: 'briefcase' })}
      ${statCard({ label: 'Scholarships', value: data.scholarshipMatches.total, foot: `${data.scholarshipMatches.eligible} eligible or likely`, iconName: 'award' })}
      ${statCard({ label: 'Saved opportunities', value: c.saved, foot: `${c.applications} active application${c.applications === 1 ? '' : 's'}`, iconName: 'bookmark' })}
      ${statCard({ label: 'Roadmap progress', value: `${c.tasksCompleted}<small>/${c.tasks}</small>`, foot: c.tasks ? 'Tasks completed' : 'Generate your roadmap', iconName: 'map' })}
    </div>

    <div class="grid-main-side">
      <div class="col">
        <div class="panel">
          <div class="panel-head">
            <div><h3>Portfolio completion</h3><p>Every area contributes a documented weight to your score</p></div>
            <a class="link" href="#/analysis">Detailed analysis →</a>
          </div>
          <div class="score-hero mb-2">
            <div class="ring" style="--value:${s.completeness}"><div style="text-align:center"><span>${s.completeness}</span><small>complete</small></div></div>
            <div class="analysis-scores">
              <div class="analysis-score"><span>Evidence</span><strong>${s.evidence}%</strong></div>
              <div class="analysis-score"><span>Skill readiness</span><strong>${s.skillReadiness}%</strong></div>
              <div class="analysis-score"><span>Goal match</span><strong>${s.goalMatch}%</strong></div>
              <div class="analysis-score"><span>Projects</span><strong>${c.projects}</strong></div>
            </div>
          </div>
          <div id="chartCompleteness" class="chart-box" style="height:300px"></div>
        </div>

        <div class="panel">
          <div class="panel-head"><div><h3>Recommended next actions</h3><p>Derived from missing sections, weak evidence and role requirements</p></div></div>
          <div class="action-list">${actions}</div>
        </div>
      </div>

      <div class="col">
        <div class="panel">
          <div class="panel-head"><div><h3>Upcoming deadlines</h3><p>Applications and saved opportunities</p></div><a class="link" href="#/applications">Track →</a></div>
          <div class="deadline-list">${deadlines}</div>
        </div>

        <div class="panel">
          <div class="panel-head"><div><h3>Skills distribution</h3><p>${c.skills} skills · ${c.evidence} evidence items</p></div><a class="link" href="#/skills">Manage →</a></div>
          <div id="chartSkills" class="chart-box chart-box--sm"></div>
        </div>

        <div class="panel">
          <div class="panel-head"><div><h3>Recent activity</h3><p>Notifications and updates</p></div><a class="link" href="#/notifications">All →</a></div>
          ${activity}
        </div>
      </div>
    </div>`;

  $('#runAnalysisBtn').addEventListener('click', async (event) => {
    setButtonLoading(event.currentTarget, true);
    try {
      await api.post('/api/analysis/portfolio', {});
      toast('Analysis complete.', 'success');
      location.hash = '#/analysis';
    } catch (error) {
      toast(error.message, 'error');
      setButtonLoading(event.currentTarget, false);
    }
  });

  makeChart('chartCompleteness', {
    type: 'bar',
    data: {
      labels: data.charts.completeness.map((c2) => c2.label),
      datasets: [{
        data: data.charts.completeness.map((c2) => c2.percent),
        backgroundColor: data.charts.completeness.map((c2) => c2.percent >= 70 ? 'rgba(34,197,94,0.75)' : c2.percent >= 40 ? 'rgba(59,130,246,0.75)' : 'rgba(245,158,11,0.75)'),
        borderRadius: 5,
        barThickness: 12
      }]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: (ctx) => `${ctx.parsed.x}%` } } },
      scales: {
        x: { min: 0, max: 100, grid: { color: 'rgba(148,163,184,0.08)' }, ticks: { callback: (v) => `${v}%` } },
        y: { grid: { display: false } }
      }
    }
  });

  if (data.charts.skillCategories.length) {
    makeChart('chartSkills', {
      type: 'doughnut',
      data: {
        labels: data.charts.skillCategories.map((r) => r.label),
        datasets: [{
          data: data.charts.skillCategories.map((r) => r.value),
          backgroundColor: COLORS.slice(0, data.charts.skillCategories.length),
          borderColor: '#101827',
          borderWidth: 3
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '62%',
        plugins: { legend: { position: 'right', labels: { boxWidth: 8, boxHeight: 8, padding: 12, font: { size: 11 } } } }
      }
    });
  }
}

/* --- Profile -------------------------------------------------------------- */
async function renderProfile() {
  const [completion] = await Promise.all([api.get('/api/profile/completion')]);
  const values = {
    ...state.profile,
    full_name: state.user.full_name,
    date_of_birth: state.user.date_of_birth || ''
  };

  const goals = state.goals.length
    ? state.goals.map((goal) => `<div class="record-item">
        <div><h4>${escapeHtml(goal.goal_title)}</h4><p>${escapeHtml(titleCase(goal.goal_type))}${goal.target_role_key ? ` · ${escapeHtml(goal.target_role_key)}` : ''}</p></div>
        <div class="record-actions">
          <button class="icon-btn" data-goal-edit="${goal.id}" aria-label="Edit goal">${icon('edit')}</button>
          <button class="icon-btn icon-btn--danger" data-goal-delete="${goal.id}" aria-label="Delete goal">${icon('trash')}</button>
        </div>
      </div>`).join('')
    : `<p class="small muted">No career goals yet. Add one so analysis can compare you against a target role.</p>`;

  $('#pageContent').innerHTML = `
    ${header({
      title: 'My Profile',
      subtitle: 'This information powers your portfolio, analysis and eligibility checks.',
      actions: `<a class="btn btn--ghost btn--sm" href="/onboarding">${icon('sparkles')} Guided setup</a>
        <button class="btn btn--primary btn--sm" id="saveProfile">${icon('check')} Save profile</button>`
    })}

    <div class="settings-grid">
      <div class="col">
        <div class="panel">
          <div class="panel-head"><div><h3>Personal information</h3><p>Your public portfolio uses these values.</p></div></div>
          <div class="photo-upload mb-3">
            <div class="preview" id="profilePhotoPreview">
              ${state.profile.profile_photo ? `<img src="/api/uploads/${escapeHtml(state.profile.profile_photo)}" alt="Profile photo">` : escapeHtml(initials(state.user.full_name))}
            </div>
            <div>
              <label class="btn btn--ghost btn--sm" for="profilePhotoInput">${icon('upload')} Change photo</label>
              <input type="file" id="profilePhotoInput" accept="image/png,image/jpeg,image/webp" hidden>
              <p class="tiny muted" style="margin:6px 0 0">Private file · never shown unless your portfolio is public.</p>
            </div>
          </div>
          <form id="profileForm" class="sp-form">
            <div class="form-grid">
              ${PROFILE_FIELDS.map((field) => fieldHtml(field, values)).join('')}
              <div class="field span-2">
                <label>Profile visibility</label>
                <select class="select" name="profile_visibility">
                  <option value="private" ${state.profile.profile_visibility !== 'public' ? 'selected' : ''}>Private (default)</option>
                  <option value="public" ${state.profile.profile_visibility === 'public' ? 'selected' : ''}>Public — allow a published portfolio</option>
                </select>
              </div>
            </div>
          </form>
        </div>

        <div class="panel">
          <div class="panel-head">
            <div><h3>Career goals</h3><p>Goals drive goal-match scoring and skill gaps.</p></div>
            <button class="btn btn--ghost btn--sm" id="addGoal">${icon('plus')} Add goal</button>
          </div>
          <div class="record-list">${goals}</div>
        </div>
      </div>

      <div class="col">
        <div class="panel">
          <div class="panel-head"><div><h3>Profile strength</h3><p>${completion.earned} of ${completion.max} points</p></div></div>
          <div class="score-row mb-2">
            <div class="ring" style="--value:${completion.score}"><div style="text-align:center"><span>${completion.score}</span><small>complete</small></div></div>
            <div class="meta"><strong>${completion.sections.filter((s) => s.percent >= 70).length}/${completion.sections.length} sections strong</strong></div>
          </div>
          <div class="bar-list">
            ${completion.sections.map((section) => `<div class="bar-item">
              <div class="top"><span>${escapeHtml(section.label)}</span><span>${section.percent}%</span></div>
              <div class="progress"><span style="width:${section.percent}%"></span></div>
            </div>`).join('')}
          </div>
        </div>

        <div class="panel">
          <div class="panel-head"><div><h3>Privacy</h3><p>Where your information appears</p></div></div>
          <dl class="detail-list">
            <div><dt>Public portfolio</dt><dd>${state.overview?.counts?.portfolio?.isPublished ? '<span class="badge badge--success badge--sm">Published</span>' : '<span class="badge badge--sm">Private</span>'}</dd></div>
            <div><dt>Email on public page</dt><dd>Hidden by default</dd></div>
            <div><dt>Documents</dt><dd>Owner-only access</dd></div>
          </dl>
          <a class="btn btn--ghost btn--sm mt-2" href="#/portfolio">Portfolio settings</a>
        </div>
      </div>
    </div>`;

  function fieldHtml(field, item) {
    const name = field.name;
    const value = item[name] ?? '';
    const label = `<label>${escapeHtml(field.label)}${field.required ? ' *' : ''}</label>`;
    if (field.type === 'textarea') {
      return `<div class="field ${field.span === 2 ? 'span-2' : ''}">${label}<textarea class="textarea" name="${name}" rows="4">${escapeHtml(value)}</textarea></div>`;
    }
    if (field.type === 'select') {
      return `<div class="field ${field.span === 2 ? 'span-2' : ''}">${label}<select class="select" name="${name}">
        ${field.options.map((o) => `<option value="${escapeHtml(o.value)}" ${String(value) === o.value ? 'selected' : ''}>${escapeHtml(o.label)}</option>`).join('')}
      </select></div>`;
    }
    return `<div class="field ${field.span === 2 ? 'span-2' : ''}">${label}<input class="input" type="${field.type || 'text'}" name="${name}" value="${escapeHtml(value)}" ${field.type === 'number' ? 'step="0.01"' : ''}></div>`;
  }

  $('#profilePhotoInput').addEventListener('change', async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    const form = new FormData();
    form.append('photo', file);
    try {
      const result = await api.upload('/api/profile/photo', form);
      state.profile.profile_photo = result.path;
      $('#profilePhotoPreview').innerHTML = `<img src="${result.url}" alt="Profile photo">`;
      $('#sidebarAvatar').innerHTML = `<img src="${result.url}" alt="">`;
      toast('Photo updated.', 'success');
    } catch (error) {
      toast(error.message, 'error');
    }
  });

  $('#saveProfile').addEventListener('click', async (event) => {
    const button = event.currentTarget;
    const form = $('#profileForm');
    const data = {};
    PROFILE_FIELDS.forEach((field) => {
      const input = form.elements[field.name];
      if (input) data[field.name] = input.value.trim() === '' ? null : input.value.trim();
    });
    data.profile_visibility = form.elements.profile_visibility.value;
    if (!data.full_name) { toast('Full name is required.', 'error'); return; }
    setButtonLoading(button, true);
    try {
      const saved = await api.put('/api/profile', data);
      state.user = saved.user;
      state.profile = saved.profile;
      toast('Profile saved.', 'success');
      $('#sidebarName').textContent = saved.user.full_name;
      $('#sidebarAvatar').innerHTML = saved.profile.profile_photo
        ? `<img src="/api/uploads/${escapeHtml(saved.profile.profile_photo)}" alt="">`
        : escapeHtml(initials(saved.user.full_name));
    } catch (error) {
      toast(error.message, error.fields ? 'Check the form' : 'Error');
      if (error.fields) {
        Object.entries(error.fields).forEach(([name, message]) => {
          const field = form.querySelector(`[name="${name}"]`)?.closest('.field');
          if (!field) return;
          field.classList.add('has-error');
          if (!field.querySelector('.error-text')) {
            const span = document.createElement('span');
            span.className = 'error-text';
            field.appendChild(span);
          }
          field.querySelector('.error-text').textContent = message;
        });
      }
    } finally {
      setButtonLoading(button, false);
    }
  });

  function goalFields() {
    return [
      { name: 'goal_type', label: 'Goal type', type: 'select', required: true, options: [
        { value: 'job', label: 'Job' }, { value: 'internship', label: 'Internship' },
        { value: 'scholarship', label: 'Scholarship' }, { value: 'freelance', label: 'Freelance work' },
        { value: 'education', label: 'Further education' }, { value: 'skill_development', label: 'Skill development' }
      ] },
      { name: 'goal_title', label: 'Goal title', required: true, placeholder: 'Frontend Developer' },
      { name: 'target_role_key', label: 'Target role (drives analysis)', type: 'select', options: [
        { value: '', label: 'No specific role' },
        ...state.careerRoles.map((r) => ({ value: r.key, label: r.name }))
      ] },
      { name: 'priority', label: 'Priority (1 = highest)', type: 'number', min: 1, max: 10, placeholder: '1' },
      { name: 'description', label: 'Description', type: 'textarea', span: 2 }
    ];
  }

  $('#addGoal').addEventListener('click', () => {
    openFormModal({
      title: 'Add a career goal',
      fields: goalFields(),
      values: { goal_type: 'job', priority: 1 },
      submitLabel: 'Add goal',
      onSubmit: async (form) => {
        await api.post('/api/profile/goals', { ...form, priority: Number(form.priority) || 1 });
        toast('Goal added.', 'success');
        await reloadProfileState();
        renderProfile();
      }
    });
  });

  $$('[data-goal-edit]').forEach((button) => {
    button.addEventListener('click', () => {
      const goal = state.goals.find((g) => g.id === Number(button.dataset.goalEdit));
      if (!goal) return;
      openFormModal({
        title: 'Edit career goal',
        fields: goalFields(),
        values: goal,
        onSubmit: async (form) => {
          await api.put(`/api/profile/goals/${goal.id}`, { ...form, priority: Number(form.priority) || 1 });
          toast('Goal updated.', 'success');
          await reloadProfileState();
          renderProfile();
        }
      });
    });
  });

  $$('[data-goal-delete]').forEach((button) => {
    button.addEventListener('click', async () => {
      const ok = await confirmDialog({ title: 'Delete this goal?', message: 'Analysis will fall back to your remaining goals.', confirmLabel: 'Delete' });
      if (!ok) return;
      await api.del(`/api/profile/goals/${button.dataset.goalDelete}`);
      toast('Goal deleted.', 'success');
      await reloadProfileState();
      renderProfile();
    });
  });
}

async function reloadProfileState() {
  const data = await api.get('/api/profile');
  state.user = data.user;
  state.profile = data.profile || state.profile;
  state.goals = data.goals || [];
  state.careerRoles = data.careerRoles || [];
}

/* --- Library pages -------------------------------------------------------- */
function libraryPrimary(key, item) {
  switch (key) {
    case 'education': return item.institution;
    case 'skills': return item.skill_name;
    case 'projects': return item.project_name;
    case 'certificates': return item.certificate_name;
    case 'experience': return `${item.job_title} — ${item.organization}`;
    case 'achievements': return item.achievement_title;
    case 'links': return titleCase(item.platform);
    case 'evidence': return item.title;
    default: return 'Record';
  }
}

function librarySecondary(key, item) {
  switch (key) {
    case 'education': return [item.degree, item.field_of_study, item.gpa ? `GPA ${item.gpa}/${item.grading_scale}` : null, titleCase(item.education_status)].filter(Boolean).join(' · ');
    case 'skills': return `${titleCase(item.proficiency_level)} · ${item.skill_category}${item.experience_months ? ` · ${item.experience_months} months` : ''}`;
    case 'projects': return [item.project_role, item.technologies].filter(Boolean).join(' · ');
    case 'certificates': return [`${item.issuing_organization}`, item.issue_date ? formatDate(item.issue_date) : null].filter(Boolean).join(' · ');
    case 'experience': return [titleCase(item.employment_type), item.start_date ? `${monthYear(item.start_date)} – ${item.end_date ? monthYear(item.end_date) : 'Present'}` : null].filter(Boolean).join(' · ');
    case 'achievements': return [titleCase(item.category), item.achievement_date ? formatDate(item.achievement_date) : null].filter(Boolean).join(' · ');
    case 'links': return item.profile_url;
    case 'evidence': return [titleCase(item.evidence_type), item.verification_status === 'self_reported' ? 'Self-reported' : item.verification_status].filter(Boolean).join(' · ');
    default: return '';
  }
}

async function renderLibrary(key) {
  const config = LIBRARY[key];
  const data = await api.get(config.endpoint);
  const items = data.items || [];
  const counts = data.evidenceCounts || {};

  const cards = items.length
    ? `<div class="grid-3">${items.map((item) => {
      const evidenceCount = key === 'skills' ? (counts[item.id] || 0) : 0;
      return `<div class="panel">
        <div class="row row--between" style="align-items:flex-start;margin-bottom:10px">
          <span class="step-icon" style="width:36px;height:36px;margin:0">${icon(config.icon)}</span>
          <div class="record-actions">
            <button class="icon-btn" data-lib-edit="${item.id}" aria-label="Edit">${icon('edit')}</button>
            <button class="icon-btn icon-btn--danger" data-lib-delete="${item.id}" aria-label="Delete">${icon('trash')}</button>
          </div>
        </div>
        <h3 class="card-title">${escapeHtml(libraryPrimary(key, item))}</h3>
        <p class="card-sub">${escapeHtml(librarySecondary(key, item) || '')}</p>
        ${key === 'skills' ? `<div class="mt-2">${evidenceCount ? `<span class="badge badge--teal badge--sm">${evidenceCount} evidence item${evidenceCount === 1 ? '' : 's'}</span>` : '<span class="badge badge--warning badge--sm">No evidence yet</span>'}</div>` : ''}
        ${key === 'projects' && (item.github_url || item.live_demo_url) ? `<div class="mt-2 chips">
          ${item.github_url ? `<a class="chip" href="${escapeHtml(item.github_url)}" target="_blank" rel="noopener noreferrer">${icon('github')} GitHub</a>` : ''}
          ${item.live_demo_url ? `<a class="chip" href="${escapeHtml(item.live_demo_url)}" target="_blank" rel="noopener noreferrer">${icon('external')} Demo</a>` : ''}
        </div>` : ''}
        ${key === 'certificates' && item.credential_url ? `<div class="mt-2"><a class="chip" href="${escapeHtml(item.credential_url)}" target="_blank" rel="noopener noreferrer">${icon('external')} Credential</a></div>` : ''}
        ${config.attachment ? `<div class="mt-2"><button class="btn btn--quiet btn--xs" data-lib-attach="${item.id}">${icon('upload')} ${item.document_path || item.file_path || item.image_path ? 'Replace file' : 'Attach file'}</button></div>` : ''}
      </div>`;
    }).join('')}</div>`
    : emptyState({
      title: `No ${config.singular}s yet`,
      message: `Add your first ${config.singular} to strengthen your portfolio and analysis.`,
      actionLabel: config.addLabel,
      actionId: 'emptyAdd'
    });

  $('#pageContent').innerHTML = `
    ${header({
      title: config.title,
      subtitle: `${items.length} record${items.length === 1 ? '' : 's'} stored in your profile.`,
      actions: `<button class="btn btn--primary btn--sm" id="addLibraryItem">${icon('plus')} ${config.addLabel}</button>`
    })}
    ${key === 'skills' ? `<div class="notice notice--info mb-3">${icon('info')}<span>A skill is a claim. Evidence linked from your projects, certificates and experience determines whether it is limited, good or strong.</span></div>` : ''}
    ${key === 'links' ? `<div class="notice mb-3">${icon('link')}<span>Links are user-provided references. SkillProof does not claim an external account has been verified.</span></div>` : ''}
    ${cards}`;

  async function openAdd() {
    openFormModal({
      title: config.addLabel,
      subtitle: config.singular === 'evidence item' ? 'Evidence can be linked to skills after it is created.' : '',
      fields: config.fields,
      wide: config.fields.length > 6,
      submitLabel: 'Save',
      onSubmit: async (form) => {
        await api.post(config.endpoint, form);
        toast(`${titleCase(config.singular)} added.`, 'success');
        render();
      }
    });
  }

  $('#addLibraryItem')?.addEventListener('click', openAdd);
  $('#emptyAdd')?.addEventListener('click', openAdd);

  $('#pageContent').addEventListener('click', async (event) => {
    const editBtn = event.target.closest('[data-lib-edit]');
    const delBtn = event.target.closest('[data-lib-delete]');
    const attachBtn = event.target.closest('[data-lib-attach]');
    if (editBtn) {
      const item = items.find((i) => i.id === Number(editBtn.dataset.libEdit));
      openFormModal({
        title: `Edit ${config.singular}`,
        fields: config.fields,
        values: item,
        wide: config.fields.length > 6,
        submitLabel: 'Update',
        onSubmit: async (form) => {
          await api.put(`${config.endpoint}/${item.id}`, form);
          toast('Updated.', 'success');
          render();
        }
      });
    }
    if (delBtn) {
      const ok = await confirmDialog({ title: `Delete this ${config.singular}?`, message: 'This cannot be undone.', confirmLabel: 'Delete' });
      if (!ok) return;
      await api.del(`${config.endpoint}/${delBtn.dataset.libDelete}`);
      toast('Deleted.', 'success');
      render();
    }
    if (attachBtn && config.attachment) {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'application/pdf,image/png,image/jpeg';
      input.addEventListener('change', async () => {
        if (!input.files[0]) return;
        const form = new FormData();
        form.append('file', input.files[0]);
        try {
          await api.upload(`${config.endpoint}/${attachBtn.dataset.libAttach}/${config.attachment.path}`, form, 'PUT');
          toast('File attached.', 'success');
          render();
        } catch (error) {
          toast(error.message, 'error');
        }
      });
      input.click();
    }
  });
}

/* --- Evidence library ----------------------------------------------------- */
async function renderEvidence() {
  const [data, skillsData] = await Promise.all([api.get('/api/evidence'), api.get('/api/skills')]);
  const items = data.items || [];
  const skills = skillsData.items || [];

  const cards = items.length
    ? `<div class="grid-3">${items.map((item) => `<div class="panel">
        <div class="row row--between" style="align-items:flex-start;margin-bottom:10px">
          <span class="step-icon" style="width:36px;height:36px;margin:0">${icon('paperclip')}</span>
          <div class="record-actions">
            <button class="icon-btn" data-evidence-map="${item.id}" aria-label="Map to skill">${icon('link')}</button>
            <button class="icon-btn" data-evidence-upload="${item.id}" aria-label="Upload file">${icon('upload')}</button>
            <button class="icon-btn icon-btn--danger" data-evidence-delete="${item.id}" aria-label="Delete">${icon('trash')}</button>
          </div>
        </div>
        <h3 class="card-title">${escapeHtml(item.title)}</h3>
        <p class="card-sub">${escapeHtml(titleCase(item.evidence_type))}${item.file_path ? ' · file attached' : ''}</p>
        <div class="chips mt-2">
          ${item.skills.length
            ? item.skills.map((s) => `<span class="chip chip--match">${escapeHtml(s.name)} <button class="icon-btn" style="width:16px;height:16px" data-evidence-unmap="${item.id}:${s.id}" aria-label="Unmap">${icon('x')}</button></span>`).join('')
            : '<span class="chip">Not mapped to a skill</span>'}
        </div>
        ${item.external_url ? `<div class="mt-2"><a class="chip" href="${escapeHtml(item.external_url)}" target="_blank" rel="noopener noreferrer">${icon('external')} Open reference</a></div>` : ''}
        ${item.file_path ? `<div class="mt-2"><a class="chip" href="/api/uploads/${escapeHtml(item.file_path)}" target="_blank" rel="noopener noreferrer">${icon('file')} View file</a></div>` : ''}
      </div>`).join('')}</div>`
    : emptyState({
      title: 'Your evidence library is empty',
      message: 'Import evidence from your existing projects, certificates and experience, or add a record manually.',
      actionLabel: 'Import from my library',
      actionId: 'syncEvidence'
    });

  $('#pageContent').innerHTML = `
    ${header({
      title: 'Evidence Library',
      subtitle: `${items.length} item${items.length === 1 ? '' : 's'} · ${skills.length} skills available to map`,
      actions: `<button class="btn btn--ghost btn--sm" id="syncEvidence">${icon('refresh')} Import from library</button>
        <button class="btn btn--primary btn--sm" id="addEvidence">${icon('plus')} Add evidence</button>`
    })}
    <div class="notice mb-3">${icon('info')}<span>Evidence maps to skills explicitly. Files are stored privately and served only to you; certificates and transcripts are never published.</span></div>
    ${cards}`;

  async function addEvidence() {
    openFormModal({
      title: 'Add evidence',
      fields: LIBRARY.evidence.fields,
      submitLabel: 'Save evidence',
      onSubmit: async (form) => {
        await api.post('/api/evidence', form);
        toast('Evidence added.', 'success');
        render();
      }
    });
  }
  $('#addEvidence')?.addEventListener('click', addEvidence);

  async function sync() {
    try {
      const result = await api.post('/api/evidence/sync-library', {});
      toast(result.created ? `${result.created} evidence item${result.created === 1 ? '' : 's'} imported from your library.` : 'Everything from your library is already imported.', result.created ? 'success' : 'info');
      render();
    } catch (error) {
      toast(error.message, 'error');
    }
  }
  $('#syncEvidence')?.addEventListener('click', sync);

  $('#pageContent').addEventListener('click', async (event) => {
    const mapBtn = event.target.closest('[data-evidence-map]');
    const delBtn = event.target.closest('[data-evidence-delete]');
    const upBtn = event.target.closest('[data-evidence-upload]');
    const unmap = event.target.closest('[data-evidence-unmap]');

    if (mapBtn) {
      const item = items.find((i) => i.id === Number(mapBtn.dataset.evidenceMap));
      const { element, close } = showModal({
        title: 'Map evidence to skills',
        subtitle: item.title,
        body: skills.length
          ? `<div class="grid-2">${skills.map((skill) => {
            const mapped = item.skills.some((s) => s.id === skill.id);
            return `<label class="checkbox"><input type="checkbox" data-map-skill value="${skill.id}" ${mapped ? 'checked' : ''}> <span>${escapeHtml(skill.skill_name)} <small class="muted">· ${skill.proficiency_level}</small></span></label>`;
          }).join('')}</div>`
          : '<p class="small muted">Add a skill first.</p>',
        footer: `<div class="row" style="justify-content:flex-end"><button class="btn btn--primary btn--sm" id="saveMappings">Save mappings</button></div>`
      });
      element.querySelector('#saveMappings').addEventListener('click', async () => {
        const checked = [...element.querySelectorAll('[data-map-skill]:checked')].map((c) => Number(c.value));
        try {
          for (const skillId of checked) {
            await api.post(`/api/evidence/${item.id}/map-skill`, { skill_id: skillId, relevance_type: 'supporting' });
          }
          for (const skill of item.skills) {
            if (!checked.includes(skill.id)) await api.del(`/api/evidence/${item.id}/map-skill/${skill.id}`);
          }
          toast('Evidence mappings saved.', 'success');
          close();
          render();
        } catch (error) {
          toast(error.message, 'error');
        }
      });
    }

    if (delBtn) {
      const ok = await confirmDialog({ title: 'Delete this evidence?', message: 'Skill coverage will be recalculated without it.', confirmLabel: 'Delete' });
      if (!ok) return;
      await api.del(`/api/evidence/${delBtn.dataset.evidenceDelete}`);
      toast('Evidence deleted.', 'success');
      render();
    }

    if (upBtn) {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'application/pdf,image/png,image/jpeg';
      input.addEventListener('change', async () => {
        if (!input.files[0]) return;
        const form = new FormData();
        form.append('file', input.files[0]);
        try {
          await api.upload(`/api/evidence/${upBtn.dataset.evidenceUpload}/file`, form);
          toast('File attached.', 'success');
          render();
        } catch (error) {
          toast(error.message, 'error');
        }
      });
      input.click();
    }

    if (unmap) {
      const [evidenceId, skillId] = unmap.dataset.evidenceUnmap.split(':');
      await api.del(`/api/evidence/${evidenceId}/map-skill/${skillId}`);
      render();
    }
  });
}

/* --- Portfolio ------------------------------------------------------------ */
const TEMPLATES = [
  ['modern', 'Modern professional', 'Clean, confident layout for general roles.'],
  ['minimal', 'Minimalist', 'Quiet typography with generous whitespace.'],
  ['creative', 'Creative', 'Expressive accents for design portfolios.'],
  ['technical', 'Technical developer', 'Code-adjacent styling with evidence emphasis.'],
  ['academic', 'Academic', 'Serif headings for research and scholarships.'],
  ['corporate', 'Corporate', 'Structured, conservative and formal.']
];

async function renderPortfolio() {
  const data = await api.get('/api/portfolio');
  const portfolio = data.portfolio;
  const sections = data.sections || [];

  if (!portfolio) {
    $('#pageContent').innerHTML = `
      ${header({ title: 'Create your portfolio', subtitle: 'One portfolio per account, with its own public URL.' })}
      <div class="panel" style="max-width:640px">
        <form id="createPortfolio" class="sp-form">
          <div class="field"><label>Portfolio title</label><input class="input" name="portfolio_title" value="${escapeHtml(state.user.full_name)} — Portfolio" required></div>
          <div class="field"><label>Public URL slug</label><input class="input" name="slug" value="${escapeHtml((state.user.full_name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''))}" placeholder="your-name"></div>
          <div class="field"><label>Tagline</label><input class="input" name="hero_tagline" value="${escapeHtml(state.profile?.professional_headline || '')}"></div>
          <div class="field"><label>About section</label><textarea class="textarea" name="about_section">${escapeHtml(state.profile?.about_me || '')}</textarea></div>
          <button class="btn btn--primary btn--sm" type="submit">Create portfolio</button>
        </form>
      </div>`;
    $('#createPortfolio').addEventListener('submit', async (event) => {
      event.preventDefault();
      const form = event.target;
      try {
        await api.post('/api/portfolio', {
          portfolio_title: form.portfolio_title.value.trim(),
          slug: form.slug.value.trim(),
          template_name: 'modern',
          accent_color: '#3B82F6',
          hero_tagline: form.hero_tagline.value.trim(),
          about_section: form.about_section.value.trim(),
          visibility: 'private',
          show_email: false,
          show_phone: false
        });
        toast('Portfolio created.', 'success');
        render();
      } catch (error) {
        toast(error.message, 'error');
      }
    });
    return;
  }

  const publicUrl = `${location.origin}/portfolio/${portfolio.slug}`;
  const previewUrl = `/portfolio.html?preview=1&id=${portfolio.id}`;

  $('#pageContent').innerHTML = `
    ${header({
      title: 'My Portfolio',
      subtitle: portfolio.is_published ? 'Published and visible at your public URL.' : 'Draft — only visible to you until published.',
      actions: `<a class="btn btn--ghost btn--sm" href="${previewUrl}" target="_blank" rel="noopener">${icon('eye')} Preview</a>
        <a class="btn btn--ghost btn--sm" href="#/export">${icon('download')} PDF</a>
        <button class="btn btn--primary btn--sm" id="publishToggle">${portfolio.is_published ? 'Unpublish' : 'Publish portfolio'}</button>`
    })}

    <div class="portfolio-layout">
      <div class="col">
        <div class="panel">
          <div class="panel-head"><div><h3>Portfolio settings</h3><p>Saved together with the publish state.</p></div></div>
          <form id="portfolioForm" class="sp-form">
            <div class="field"><label>Portfolio title</label><input class="input" name="portfolio_title" value="${escapeHtml(portfolio.portfolio_title)}" required></div>
            <div class="field"><label>Public URL slug</label>
              <input class="input" name="slug" value="${escapeHtml(portfolio.slug)}">
              <span class="hint">${escapeHtml(location.origin)}/portfolio/<strong>${escapeHtml(portfolio.slug)}</strong></span>
            </div>
            <div class="field"><label>Tagline</label><input class="input" name="hero_tagline" value="${escapeHtml(portfolio.hero_tagline || '')}"></div>
            <div class="field"><label>About section</label><textarea class="textarea" name="about_section" rows="5">${escapeHtml(portfolio.about_section || '')}</textarea></div>
            <div class="field"><label>Accent colour</label>
              <div class="row"><input type="color" name="accent_color" value="${escapeHtml(portfolio.accent_color)}" style="width:46px;height:38px;background:transparent;border:1px solid var(--border);border-radius:9px;padding:3px">
                <span class="small muted">${escapeHtml(portfolio.accent_color)}</span></div>
            </div>
            <div class="field"><label class="checkbox"><input type="checkbox" name="show_email" ${portfolio.show_email ? 'checked' : ''}> <span>Show email on public portfolio</span></label></div>
            <div class="field"><label class="checkbox"><input type="checkbox" name="show_phone" ${portfolio.show_phone ? 'checked' : ''}> <span>Show phone on public portfolio</span></label></div>
            <input type="hidden" name="visibility" value="${portfolio.visibility}">
            <input type="hidden" name="template_name" value="${portfolio.template_name}">
            <button class="btn btn--primary btn--sm" type="submit">${icon('check')} Save settings</button>
          </form>
        </div>

        <div class="panel">
          <div class="panel-head"><div><h3>Sections</h3><p>Order and visibility of your public page and PDF.</p></div></div>
          <div id="sectionList">
            ${sections.map((section, index) => `<div class="section-toggle" data-section="${section.section_type}">
              <button class="task-check ${section.is_visible ? 'is-completed' : ''}" data-toggle-section aria-label="Toggle visibility">${icon('check')}</button>
              <span class="name">${escapeHtml(section.section_type)}</span>
              <div class="move">
                <button class="icon-btn" data-move="${index}:up" ${index === 0 ? 'disabled' : ''}>${icon('arrowLeft')}</button>
                <button class="icon-btn" data-move="${index}:down" ${index === sections.length - 1 ? 'disabled' : ''}>${icon('arrowRight')}</button>
              </div>
            </div>`).join('')}
          </div>
        </div>
      </div>

      <div class="col">
        <div class="panel">
          <div class="panel-head"><div><h3>Presentation</h3><p>Choose a template.</p></div><a class="link" href="#/templates">All templates →</a></div>
          <div class="template-grid">
            ${TEMPLATES.slice(0, 3).map(([key, name, desc]) => `
              <button class="template-option ${portfolio.template_name === key ? 'is-selected' : ''}" data-template="${key}">
                <div class="template-preview template-preview--${key}">
                  <span class="t-line t-line--accent"></span>
                  <span class="t-line"></span><span class="t-line t-line--short"></span>
                  <span class="t-block"></span>
                </div>
                <div class="template-name">${name} ${portfolio.template_name === key ? icon('check') : ''}</div>
              </button>`).join('')}
          </div>
        </div>

        <div class="panel">
          <div class="panel-head"><div><h3>Public URL</h3><p>${portfolio.is_published ? 'Live' : 'Not published'}</p></div>${statusBadge(portfolio.is_published ? 'open' : 'unverified')}</div>
          <div class="input" style="font-size:12px;word-break:break-all">${escapeHtml(publicUrl)}</div>
          <div class="row mt-2" style="flex-wrap:wrap">
            <a class="btn btn--ghost btn--sm ${portfolio.is_published ? '' : 'disabled'}" href="${portfolio.is_published ? `/portfolio/${encodeURIComponent(portfolio.slug)}` : '#'}" target="_blank" rel="noopener" ${portfolio.is_published ? '' : 'aria-disabled="true"'}>${icon('external')} Open page</a>
            <button class="btn btn--quiet btn--sm" id="copyUrl">${icon('link')} Copy link</button>
          </div>
          <div class="notice mt-2">${icon('info')}<span>Email and phone stay hidden unless you enable them above. Documents are never published.</span></div>
        </div>
      </div>
    </div>`;

  $('#publishToggle').addEventListener('click', async (event) => {
    const button = event.currentTarget;
    setButtonLoading(button, true);
    try {
      if (portfolio.is_published) {
        await api.post(`/api/portfolio/${portfolio.id}/unpublish`, {});
        toast('Portfolio unpublished. The link no longer resolves.', 'success');
      } else {
        const result = await api.post(`/api/portfolio/${portfolio.id}/publish`, {});
        toast(`Portfolio published at ${result.url}`, 'success');
      }
      render();
    } catch (error) {
      toast(error.message, 'error');
      setButtonLoading(button, false);
    }
  });

  $('#copyUrl')?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      toast('Public URL copied.', 'success');
    } catch (_) {
      toast('Copy failed — select the URL manually.', 'error');
    }
  });

  $('#portfolioForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.target;
    try {
      await api.put(`/api/portfolio/${portfolio.id}`, {
        portfolio_title: form.portfolio_title.value.trim(),
        slug: form.slug.value.trim(),
        template_name: form.template_name.value,
        accent_color: form.accent_color.value,
        hero_tagline: form.hero_tagline.value.trim(),
        about_section: form.about_section.value.trim(),
        visibility: portfolio.visibility,
        show_email: form.show_email.checked,
        show_phone: form.show_phone.checked
      });
      toast('Portfolio saved.', 'success');
      render();
    } catch (error) {
      toast(error.message, 'error');
    }
  });

  $$('[data-template]').forEach((button) => {
    button.addEventListener('click', async () => {
      try {
        await api.put(`/api/portfolio/${portfolio.id}`, {
          portfolio_title: portfolio.portfolio_title,
          slug: portfolio.slug,
          template_name: button.dataset.template,
          accent_color: portfolio.accent_color,
          hero_tagline: portfolio.hero_tagline,
          about_section: portfolio.about_section,
          visibility: portfolio.visibility,
          show_email: Boolean(portfolio.show_email),
          show_phone: Boolean(portfolio.show_phone)
        });
        toast('Template updated.', 'success');
        render();
      } catch (error) {
        toast(error.message, 'error');
      }
    });
  });

  $$('[data-toggle-section]').forEach((button) => {
    button.addEventListener('click', async () => {
      const row = button.closest('[data-section]');
      const updated = sections.map((s) => ({
        type: s.section_type,
        visible: s.section_type === row.dataset.section ? !s.is_visible : Boolean(s.is_visible)
      }));
      try {
        await api.put(`/api/portfolio/${portfolio.id}/sections`, { sections: updated });
        render();
      } catch (error) {
        toast(error.message, 'error');
      }
    });
  });

  $$('[data-move]').forEach((button) => {
    button.addEventListener('click', async () => {
      const [indexRaw, direction] = button.dataset.move.split(':');
      const index = Number(indexRaw);
      const swap = direction === 'up' ? index - 1 : index + 1;
      if (swap < 0 || swap >= sections.length) return;
      const ordered = sections.slice();
      [ordered[index], ordered[swap]] = [ordered[swap], ordered[index]];
      try {
        await api.put(`/api/portfolio/${portfolio.id}/sections`, {
          sections: ordered.map((s) => ({ type: s.section_type, visible: Boolean(s.is_visible) }))
        });
        render();
      } catch (error) {
        toast(error.message, 'error');
      }
    });
  });
}

/* --- Templates ------------------------------------------------------------ */
async function renderTemplates() {
  const data = await api.get('/api/portfolio');
  const portfolio = data.portfolio;
  if (!portfolio) {
    $('#pageContent').innerHTML = header({ title: 'Portfolio templates', subtitle: 'Create a portfolio first.' }) +
      `<div class="notice">${icon('info')}<span>You need a portfolio before choosing a template. <a href="#/portfolio">Create one</a>.</span></div>`;
    return;
  }

  $('#pageContent').innerHTML = `
    ${header({ title: 'Portfolio templates', subtitle: 'Template changes apply immediately to your preview, public page and PDF.' })}
    <div class="grid-3">
      ${TEMPLATES.map(([key, name, desc]) => `
        <div class="panel">
          <div class="template-option ${portfolio.template_name === key ? 'is-selected' : ''}" style="width:100%;cursor:default">
            <div class="template-preview template-preview--${key}" style="height:120px">
              <span class="t-line t-line--accent"></span><span class="t-line"></span><span class="t-line t-line--short"></span>
              <span class="t-block"></span><span class="t-block" style="height:18px"></span>
            </div>
          </div>
          <h3 class="card-title mt-2">${escapeHtml(name)}</h3>
          <p class="card-sub">${escapeHtml(desc)}</p>
          <div class="row mt-2">
            <button class="btn ${portfolio.template_name === key ? 'btn--ghost' : 'btn--primary'} btn--sm" data-template="${key}" ${portfolio.template_name === key ? 'disabled' : ''}>
              ${portfolio.template_name === key ? 'Current template' : 'Use this template'}
            </button>
            <a class="btn btn--quiet btn--sm" href="#/portfolio">${icon('eye')} Preview</a>
          </div>
        </div>`).join('')}
    </div>`;

  $$('[data-template]').forEach((button) => {
    button.addEventListener('click', async () => {
      try {
        await api.put(`/api/portfolio/${portfolio.id}`, {
          portfolio_title: portfolio.portfolio_title,
          slug: portfolio.slug,
          template_name: button.dataset.template,
          accent_color: portfolio.accent_color,
          hero_tagline: portfolio.hero_tagline,
          about_section: portfolio.about_section,
          visibility: portfolio.visibility,
          show_email: Boolean(portfolio.show_email),
          show_phone: Boolean(portfolio.show_phone)
        });
        toast('Template applied.', 'success');
        renderTemplates();
      } catch (error) {
        toast(error.message, 'error');
      }
    });
  });
}

/* --- Analysis ------------------------------------------------------------- */
async function renderAnalysis() {
  const data = await api.get('/api/analysis/portfolio/latest');
  const analysis = data.analysis;

  if (!analysis) {
    $('#pageContent').innerHTML = header({
      title: 'Portfolio analysis',
      subtitle: 'Rules-based, documented and explainable.'
    }) + `<div class="panel">${emptyState({
      title: 'No analysis yet',
      message: 'Run the analysis engine to score completeness, evidence coverage and career-goal compatibility.',
      actionLabel: 'Analyse my portfolio',
      actionId: 'firstAnalysis',
      iconName: 'chart'
    })}</div>`;
    $('#firstAnalysis')?.addEventListener('click', runAnalysis);
    return;
  }

  const goal = analysis.goal || { configured: false };
  const evidenceSkills = analysis.evidence?.skills || [];

  $('#pageContent').innerHTML = `
    ${header({
      title: 'Portfolio analysis',
      subtitle: `Generated ${timeAgo(analysis.generatedAt)}${analysis.targetRole ? ` · compared with ${analysis.targetRole.name}` : ''}`,
      actions: `<button class="btn btn--primary btn--sm" id="rerunAnalysis">${icon('refresh')} Re-run analysis</button>`
    })}

    <div class="panel mb-2">
      <div class="score-hero">
        <div class="ring" style="--value:${analysis.overall};width:140px;height:140px">
          <div style="text-align:center"><span style="font-size:2rem">${analysis.overall}</span><small>overall</small></div>
        </div>
        <div>
          <h3 style="margin-bottom:6px">${escapeHtml(analysis.summary || '')}</h3>
          <div class="analysis-scores">
            <div class="analysis-score"><span>Completeness</span><strong>${analysis.scores.completeness}%</strong></div>
            <div class="analysis-score"><span>Evidence</span><strong>${analysis.scores.evidence}%</strong></div>
            <div class="analysis-score"><span>Skill readiness</span><strong>${analysis.scores.skillReadiness}%</strong></div>
            <div class="analysis-score"><span>Goal match</span><strong>${analysis.scores.goalMatch}%</strong></div>
          </div>
        </div>
      </div>
      <p class="tiny muted mt-2">Overall = completeness 35% + evidence 25% + skill readiness 15% + goal match 25%. Goal matching requires a target role.</p>
    </div>

    <div class="grid-main-side mb-2">
      <div class="panel">
        <div class="panel-head"><div><h3>Section scores</h3><p>Documented weights, out of ${analysis.completeness?.max || 100} points</p></div></div>
        ${(analysis.completeness?.sections || []).map((section) => `<div class="section-score">
          <span class="name">${escapeHtml(section.label)}</span>
          <div class="progress ${section.percent < 40 ? 'progress--warning' : ''}"><span style="width:${section.percent}%"></span></div>
          <span class="num">${section.earned}/${section.max}</span>
        </div>`).join('')}
        <div class="mt-2">${(analysis.completeness?.sections || []).flatMap((s) => s.missing.map((m) => `<div class="small muted">• ${escapeHtml(m)}</div>`)).slice(0, 6).join('')}</div>
      </div>

      <div class="panel">
        <div class="panel-head"><div><h3>Career goal compatibility</h3><p>${goal.configured ? escapeHtml(goal.roleName) : 'No target role selected'}</p></div></div>
        ${goal.configured ? `
          <div class="score-row mb-2">
            <div class="ring ring--teal" style="--value:${goal.score};width:92px;height:92px"><div style="text-align:center"><span style="font-size:1.2rem">${goal.score}%</span><small>match</small></div></div>
            <div class="meta"><strong>${goal.covered.length} covered · ${goal.partial.length} partial · ${goal.missing.length} missing</strong></div>
          </div>
          <div class="chips">
            ${goal.missing.slice(0, 6).map((m) => `<span class="chip chip--missing">${escapeHtml(m.skill)}</span>`).join('')}
            ${goal.partial.slice(0, 6).map((m) => `<span class="chip">${escapeHtml(m.skill)}</span>`).join('')}
          </div>
          <a class="btn btn--ghost btn--sm mt-2" href="#/gaps">Open skill gap analysis</a>`
        : `<p class="small muted">Add a career goal with a target role to measure compatibility. <a href="#/profile">Add goal</a></p>`}
      </div>
    </div>

    <div class="grid-main-side mb-2">
      <div class="panel">
        <div class="panel-head"><div><h3>Skill evidence</h3><p>${analysis.evidence?.coveragePercent || 0}% of skills have supporting evidence</p></div><a class="link" href="#/evidence">Evidence library →</a></div>
        ${evidenceSkills.length ? evidenceSkills.map((skill) => `<div class="skill-evidence-row">
          <div class="skill-main">
            <h4>${escapeHtml(skill.skillName)}
              <span class="badge badge--sm ${skill.strength >= 2 ? 'badge--success' : skill.strength === 1 ? 'badge--warning' : 'badge--danger'}">${escapeHtml(skill.label)}</span>
            </h4>
            <p>${escapeHtml(titleCase(skill.proficiency))} · ${escapeHtml(skill.explanation)}</p>
            ${skill.items.length ? `<div class="chips mt-1">${skill.items.slice(0, 3).map((i) => `<span class="chip">${escapeHtml(i.title)}</span>`).join('')}</div>` : ''}
          </div>
          <span class="evidence-dots" aria-label="Evidence strength ${skill.strength} of 3">
            ${[0, 1, 2].map((i) => `<i class="${i < skill.strength ? 'on' : ''}"></i>`).join('')}
          </span>
        </div>`).join('') : '<p class="small muted">Add skills to see evidence analysis.</p>'}
      </div>

      <div class="panel">
        <div class="panel-head"><div><h3>Recommended improvements</h3><p>Ordered by impact</p></div></div>
        ${(analysis.recommendations || []).map((rec) => `<div class="reco-card">
          <div class="reco-head"><h4>${escapeHtml(rec.title)}</h4><span class="badge ${rec.impact === 'high' ? 'badge--warning' : ''} badge--sm">${escapeHtml(rec.impact)}</span></div>
          <p>${escapeHtml(rec.detail)}</p>
        </div>`).join('') || '<p class="small muted">No recommendations — your portfolio is in good shape.</p>'}
      </div>
    </div>`;

  $('#rerunAnalysis')?.addEventListener('click', runAnalysis);
}

async function runAnalysis(event) {
  const button = event?.currentTarget;
  setButtonLoading(button, true);
  try {
    await api.post('/api/analysis/portfolio', {});
    toast('Analysis complete.', 'success');
    render();
  } catch (error) {
    toast(error.message, 'error');
    setButtonLoading(button, false);
  }
}

/* --- Skill gaps ----------------------------------------------------------- */
async function renderGaps() {
  const latest = state.gapResult || null;
  const stored = await api.get('/api/analysis/skill-gaps');
  const report = latest?.report || stored.report;

  const result = latest;
  const missing = result?.missingSkills || report?.missingSkills || [];
  const weak = result?.weakSkills || report?.weakSkills || [];

  $('#pageContent').innerHTML = `
    ${header({
      title: 'Skill gap analysis',
      subtitle: 'Every gap maps to a requirement of your target role.',
      actions: `<button class="btn btn--primary btn--sm" id="runGap">${icon('target')} Analyse gaps</button>`
    })}

    ${!report && !result ? `<div class="panel">${emptyState({
      title: 'No gap report yet',
      message: 'Choose a target role, then run the analysis to see missing skills, weak evidence and a roadmap.',
      actionLabel: 'Run gap analysis',
      actionId: 'runGapEmpty',
      iconName: 'target'
    })}</div>` : `
      <div class="grid-main-side mb-2">
        <div class="panel">
          <div class="panel-head"><div><h3>Readiness${result?.targetRoleName ? ` for ${escapeHtml(result.targetRoleName)}` : ''}</h3><p>${escapeHtml(result?.summary || report?.summary || '')}</p></div></div>
          <div class="score-row">
            <div class="ring ring--violet" style="--value:${result?.readinessScore ?? report?.readinessScore ?? 0}">
              <div style="text-align:center"><span>${result?.readinessScore ?? report?.readinessScore ?? 0}%</span><small>ready</small></div>
            </div>
            <div class="meta">
              <strong>${missing.length} missing · ${weak.length} need strengthening</strong>
              <p class="small muted" style="margin:4px 0 0">Weighted by each requirement's importance for the role.</p>
            </div>
          </div>
          <div class="mt-2">
            <span class="label">Missing skills</span>
            <div class="chips mt-1">${missing.map((s) => `<span class="chip chip--missing">${escapeHtml(s)}</span>`).join('') || '<span class="chip">None</span>'}</div>
          </div>
          <div class="mt-2">
            <span class="label">Weak or unsupported</span>
            <div class="chips mt-1">${weak.map((s) => `<span class="chip">${escapeHtml(s)}</span>`).join('') || '<span class="chip">None</span>'}</div>
          </div>
        </div>

        <div class="panel">
          <div class="panel-head"><div><h3>How to close the gaps</h3><p>Recommendations are generated from role requirements.</p></div></div>
          ${(result?.recommendations || []).slice(0, 4).map((rec) => `<div class="reco-card">
            <div class="reco-head"><h4>${escapeHtml(rec.skill)}</h4><span class="badge badge--sm ${rec.priority === 'high' ? 'badge--warning' : ''}">${escapeHtml(rec.priority)}</span></div>
            <p>${escapeHtml(rec.whyItMatters)}</p>
          </div>`).join('') || `<p class="small muted">Run the analysis to generate recommendations.</p>`}
          <a class="btn btn--ghost btn--sm mt-2" href="#/roadmap">${icon('map')} Open learning roadmap</a>
        </div>
      </div>

      ${result?.recommendations?.length ? `<div class="panel">
        <div class="panel-head"><div><h3>Detailed recommendations</h3><p>What to learn, what to build and what evidence to create</p></div></div>
        ${result.recommendations.map((rec) => `<div class="reco-card">
          <div class="reco-head">
            <h4>${escapeHtml(rec.skill)} <span class="badge badge--sm">${escapeHtml(titleCase(rec.category))}</span></h4>
            <span class="badge badge--sm ${rec.priority === 'high' ? 'badge--warning' : ''}">${escapeHtml(rec.priority)} priority</span>
          </div>
          <p class="mb-1">${escapeHtml(rec.whyItMatters)}</p>
          <dl class="detail-list">
            <div><dt>Current status</dt><dd>${escapeHtml(rec.currentStatus)}</dd></div>
            <div><dt>Required level</dt><dd>${escapeHtml(titleCase(rec.requiredLevel))}</dd></div>
            <div><dt>Learning action</dt><dd>${escapeHtml(rec.learningAction)}</dd></div>
            <div><dt>Practical project</dt><dd>${escapeHtml(rec.practicalProject)}</dd></div>
            <div><dt>Evidence to create</dt><dd>${escapeHtml(rec.evidenceToCreate)}</dd></div>
          </dl>
          ${rec.resourceUrl ? `<a class="btn btn--quiet btn--xs mt-1" href="${escapeHtml(rec.resourceUrl)}" target="_blank" rel="noopener noreferrer">${icon('external')} Learning resource</a>` : ''}
        </div>`).join('')}
      </div>` : ''}
    `}`;

  const run = async (event) => {
    const button = event?.currentTarget;
    setButtonLoading(button, true);
    try {
      const data = await api.post('/api/analysis/skill-gaps', {});
      state.gapResult = data;
      toast(data.tasksCreated ? `Gap report ready · ${data.tasksCreated} roadmap tasks created.` : 'Gap report updated.', 'success');
      renderGaps();
    } catch (error) {
      toast(error.message, 'error');
      setButtonLoading(button, false);
    }
  };

  $('#runGap')?.addEventListener('click', run);
  $('#runGapEmpty')?.addEventListener('click', run);
}

/* --- Roadmap -------------------------------------------------------------- */
async function renderRoadmap() {
  const data = await api.get('/api/learning-roadmap');
  const { items, stats } = data;
  const groups = [
    ['in_progress', 'In progress'],
    ['pending', 'To do'],
    ['completed', 'Completed']
  ];

  const taskHtml = (task) => `<div class="task-item ${task.status === 'completed' ? 'is-completed' : ''}">
    <button class="task-check" data-task-toggle="${task.id}" aria-label="Toggle task">${icon('check')}</button>
    <div class="task-body">
      <p class="task-title">${escapeHtml(task.task_title)}</p>
      ${task.description ? `<p>${escapeHtml(task.description)}</p>` : ''}
      <div class="task-meta">
        ${task.skill_name ? `<span class="badge badge--sm">${escapeHtml(task.skill_name)}</span>` : ''}
        <span class="badge badge--sm ${task.priority === 'high' ? 'badge--warning' : ''}">${escapeHtml(task.priority)}</span>
        ${task.estimated_duration ? `<span><span style="display:inline-flex;vertical-align:-2px;margin-right:3px">${icon('clock')}</span>${escapeHtml(task.estimated_duration)}</span>` : ''}
        ${task.resource_url ? `<a href="${escapeHtml(task.resource_url)}" target="_blank" rel="noopener noreferrer">Resource</a>` : ''}
      </div>
    </div>
    <button class="icon-btn icon-btn--danger" data-task-delete="${task.id}" aria-label="Delete task">${icon('trash')}</button>
  </div>`;

  $('#pageContent').innerHTML = `
    ${header({
      title: 'Learning roadmap',
      subtitle: 'Complete tasks to build evidence, then re-run your analysis.',
      actions: `<button class="btn btn--ghost btn--sm" id="addTask">${icon('plus')} Add task</button>
        <button class="btn btn--primary btn--sm" id="generateTasks">${icon('refresh')} Generate from gaps</button>`
    })}

    <div class="panel mb-2">
      <div class="row row--between mb-1">
        <div><h3 class="card-title" style="margin:0">Progress</h3><p class="card-sub" style="margin:0">${stats.completed} of ${stats.total} tasks complete</p></div>
        <span class="badge badge--teal">${stats.progressPercent}%</span>
      </div>
      <div class="progress"><span style="width:${stats.progressPercent}%"></span></div>
      <div class="row mt-2" style="gap:20px;flex-wrap:wrap">
        <span class="small muted">In progress: <strong style="color:var(--text)">${stats.inProgress}</strong></span>
        <span class="small muted">Pending: <strong style="color:var(--text)">${stats.pending}</strong></span>
        <span class="small muted">Completed: <strong style="color:var(--text)">${stats.completed}</strong></span>
      </div>
    </div>

    ${stats.total === 0 ? `<div class="panel">${emptyState({
      title: 'No roadmap tasks yet',
      message: 'Generate tasks from your skill gap analysis, or add your own.',
      actionLabel: 'Generate roadmap',
      actionId: 'generateEmpty',
      iconName: 'map'
    })}</div>` : groups.map(([status, label]) => {
      const tasks = items.filter((t) => t.status === status);
      if (!tasks.length) return '';
      return `<div class="task-group">
        <h3>${label} <span class="badge badge--sm">${tasks.length}</span></h3>
        ${tasks.map(taskHtml).join('')}
      </div>`;
    }).join('')}`;

  const generate = async (event) => {
    const button = event?.currentTarget;
    setButtonLoading(button, true);
    try {
      const result = await api.post('/api/learning-roadmap/generate', {});
      toast(result.tasksCreated ? `${result.tasksCreated} new tasks added.` : 'No new tasks — your roadmap is up to date.', 'success');
      renderRoadmap();
    } catch (error) {
      toast(error.message, 'error');
      setButtonLoading(button, false);
    }
  };

  $('#generateTasks')?.addEventListener('click', generate);
  $('#generateEmpty')?.addEventListener('click', generate);

  $('#addTask').addEventListener('click', () => {
    openFormModal({
      title: 'Add a roadmap task',
      fields: [
        { name: 'task_title', label: 'Task title', required: true, span: 2 },
        { name: 'skill_name', label: 'Related skill' },
        { name: 'priority', label: 'Priority', type: 'select', options: [
          { value: 'high', label: 'High' }, { value: 'medium', label: 'Medium' }, { value: 'low', label: 'Low' }
        ] },
        { name: 'estimated_duration', label: 'Estimated duration', placeholder: '1 week' },
        { name: 'resource_url', label: 'Resource URL', type: 'url' },
        { name: 'description', label: 'Description', type: 'textarea', span: 2 }
      ],
      submitLabel: 'Add task',
      onSubmit: async (form) => {
        await api.post('/api/learning-roadmap/tasks', { ...form, task_type: 'custom' });
        toast('Task added.', 'success');
        renderRoadmap();
      }
    });
  });

  $('#pageContent').addEventListener('click', async (event) => {
    const toggle = event.target.closest('[data-task-toggle]');
    const del = event.target.closest('[data-task-delete]');
    if (toggle) {
      const task = items.find((t) => t.id === Number(toggle.dataset.taskToggle));
      const next = task.status === 'completed' ? 'pending' : task.status === 'pending' ? 'in_progress' : 'completed';
      try {
        await api.put(`/api/learning-roadmap/tasks/${task.id}`, { status: next });
        renderRoadmap();
      } catch (error) {
        toast(error.message, 'error');
      }
    }
    if (del) {
      const ok = await confirmDialog({ title: 'Delete this task?', message: 'Progress on this task will be lost.', confirmLabel: 'Delete' });
      if (!ok) return;
      await api.del(`/api/learning-roadmap/tasks/${del.dataset.taskDelete}`);
      renderRoadmap();
    }
  });
}

/* --- Opportunities shared ------------------------------------------------- */
function jobCardHtml(job) {
  const match = job.match;
  const salary = job.salaryMin || job.salaryMax
    ? `${money(job.salaryMin, job.salaryCurrency) || '—'}${job.salaryMax ? ` – ${money(job.salaryMax, job.salaryCurrency)}` : ''}`
    : 'Salary not provided';
  return `<div class="opp-card">
    <div class="opp-top">
      <div>
        <h3>${escapeHtml(job.title)}</h3>
        <p class="org">${escapeHtml(job.company)}</p>
      </div>
      <div class="match-badge ${scoreBadgeClass(match.matchScore)}" style="--v:${match.matchScore}"><span>${match.matchScore}%</span></div>
    </div>
    <div class="opp-badges">
      ${statusBadge(match.eligibility)}
      ${job.isDemo ? '<span class="badge badge--demo">Demo data</span>' : statusBadge(job.verificationStatus)}
      <span class="badge badge--sm">${escapeHtml(titleCase(job.employmentType))}</span>
    </div>
    <div class="opp-meta">
      <span>${icon('pin')} ${escapeHtml(job.location || 'Not provided')}</span>
      <span>${icon('briefcase')} ${escapeHtml(titleCase(job.workType))}</span>
      <span>${icon('user')} ${escapeHtml(titleCase(job.experienceLevel))}</span>
      <span>${icon('calendar')} ${job.deadline ? `Closes ${formatDate(job.deadline)}` : 'No deadline published'}</span>
    </div>
    <div class="opp-meta"><span>${icon('chart')} ${escapeHtml(salary)}</span></div>
    <div class="opp-skills">
      ${match.matchedSkills.slice(0, 4).map((s) => `<span class="chip chip--match">${escapeHtml(s)}</span>`).join('')}
      ${match.missingSkills.slice(0, 3).map((s) => `<span class="chip chip--missing">${escapeHtml(s)}</span>`).join('')}
    </div>
    <div class="opp-foot">
      <button class="btn btn--ghost btn--xs" data-action="job-detail" data-id="${job.id}">${icon('eye')} Details</button>
      <button class="btn ${job.saved ? 'btn--quiet' : 'btn--ghost'} btn--xs" data-action="job-save" data-id="${job.id}" data-saved="${job.saved ? '1' : '0'}">${icon('bookmark')} ${job.saved ? 'Saved' : 'Save'}</button>
      <button class="btn btn--primary btn--xs" data-action="job-track" data-id="${job.id}">${icon('send')} Track</button>
    </div>
  </div>`;
}

function scholarshipCardHtml(item) {
  const match = item.match;
  const funding = item.fundingAmount ? money(item.fundingAmount, item.fundingCurrency) : null;
  return `<div class="opp-card">
    <div class="opp-top">
      <div>
        <h3>${escapeHtml(item.name)}</h3>
        <p class="org">${escapeHtml(item.provider)}</p>
      </div>
      <div class="match-badge ${match.eligible ? 'match-badge--good' : match.status === 'not_eligible' ? 'match-badge--low' : 'match-badge--mid'}" style="--v:${match.matchScore}"><span>${match.matchScore}%</span></div>
    </div>
    <div class="opp-badges">
      ${statusBadge(match.status)}
      ${item.isDemo ? '<span class="badge badge--demo">Demo data</span>' : statusBadge(item.verificationStatus)}
      <span class="badge badge--sm">${escapeHtml(titleCase(item.fundingType))}</span>
    </div>
    <div class="opp-meta">
      <span>${icon('globe')} ${escapeHtml(item.country || 'Not provided')}</span>
      <span>${icon('book')} ${escapeHtml(titleCase(item.degreeLevel))}</span>
      <span>${icon('calendar')} ${item.deadline ? `Closes ${formatDate(item.deadline)}` : 'No deadline published'}</span>
    </div>
    <div class="opp-meta"><span>${icon('award')} ${escapeHtml(funding || item.fundingCoverage || 'Funding not provided')}</span></div>
    <div class="opp-skills">
      ${match.matchedCriteria.slice(0, 3).map((c) => `<span class="chip chip--match">${escapeHtml(titleCase(c.key))}</span>`).join('')}
      ${match.missingCriteria.slice(0, 3).map((c) => `<span class="chip chip--missing">${escapeHtml(titleCase(c.key))}</span>`).join('')}
    </div>
    <div class="opp-foot">
      <button class="btn btn--ghost btn--xs" data-action="schol-detail" data-id="${item.id}">${icon('eye')} Details</button>
      <button class="btn ${item.saved ? 'btn--quiet' : 'btn--ghost'} btn--xs" data-action="schol-save" data-id="${item.id}" data-saved="${item.saved ? '1' : '0'}">${icon('bookmark')} ${item.saved ? 'Saved' : 'Save'}</button>
      <button class="btn btn--primary btn--xs" data-action="schol-track" data-id="${item.id}">${icon('send')} Track</button>
    </div>
  </div>`;
}

function bindGlobalActions() {
  document.addEventListener('click', async (event) => {
    const target = event.target.closest('[data-action]');
    if (!target) return;
    const action = target.dataset.action;
    const id = Number(target.dataset.id);
    try {
      if (action === 'job-detail') await showJobDetail(id);
      if (action === 'job-save') await toggleSaved('job', id, target.dataset.saved === '1');
      if (action === 'job-track') await trackOpportunity('job', id);
      if (action === 'schol-detail') await showScholarshipDetail(id);
      if (action === 'schol-save') await toggleSaved('scholarship', id, target.dataset.saved === '1');
      if (action === 'schol-track') await trackOpportunity('scholarship', id);
    } catch (error) {
      toast(error.message, 'error');
    }
  });
}

async function toggleSaved(type, id, isSaved) {
  if (isSaved) {
    await api.del(`/api/saved-opportunities/by-opportunity/${type}/${id}`);
    toast('Removed from saved opportunities.', 'success');
  } else {
    await api.post('/api/saved-opportunities', { opportunity_type: type, opportunity_id: id });
    toast('Saved to your opportunities.', 'success');
  }
  render();
  refreshNotifications();
}

async function trackOpportunity(type, id) {
  try {
    await api.post('/api/applications', { opportunity_type: type, opportunity_id: id, application_status: 'interested' });
    toast('Added to My Applications. Update its status as you progress.', 'success');
    refreshNotifications();
  } catch (error) {
    if (error.status === 409) toast('You are already tracking this opportunity.', 'info');
    else throw error;
  }
}

async function showJobDetail(id) {
  const data = await api.get(`/api/jobs/${id}`);
  const match = data.match;
  const requirements = data.requirements || [];
  const required = requirements.filter((r) => r.requirement_type === 'required');
  const preferred = requirements.filter((r) => r.requirement_type === 'preferred');
  const breakdown = Object.entries(match.breakdown || {});

  const body = `
    <div class="row row--between mb-2" style="align-items:flex-start">
      <div>
        <div class="chips mb-1">${statusBadge(match.eligibility)}${data.isDemo ? '<span class="badge badge--demo">Demo data</span>' : statusBadge(data.verificationStatus)}${match.expired ? '<span class="badge badge--danger">Closed</span>' : ''}</div>
        <p class="small muted" style="margin:0">${escapeHtml(data.company)} · ${escapeHtml(data.location || 'Location not provided')} · ${escapeHtml(titleCase(data.workType))}</p>
      </div>
      <div class="match-badge ${scoreBadgeClass(match.matchScore)}" style="--v:${match.matchScore}"><span>${match.matchScore}%</span></div>
    </div>

    ${data.isDemo ? `<div class="notice notice--warning mb-2">${icon('alert')}<span>This is a labelled DEMO record used to demonstrate matching. It is not a live vacancy${data.applicationUrl ? '' : ' and has no application link'}.</span></div>` : ''}

    <div class="detail-grid">
      <div>
        <h4 style="font-size:13px;margin-bottom:6px">Role description</h4>
        <p class="small muted">${escapeHtml(data.description)}</p>
        <h4 style="font-size:13px;margin:14px 0 6px">Required skills</h4>
        <div class="chips">${required.map((r) => `<span class="chip ${match.matchedSkills.includes(r.skill_name) ? 'chip--match' : 'chip--missing'}">${escapeHtml(r.skill_name)}${r.is_mandatory ? ' · mandatory' : ''}</span>`).join('') || '<span class="chip">Not provided</span>'}</div>
        <h4 style="font-size:13px;margin:14px 0 6px">Preferred skills</h4>
        <div class="chips">${preferred.map((r) => `<span class="chip">${escapeHtml(r.skill_name)}</span>`).join('') || '<span class="chip">None listed</span>'}</div>
        <h4 style="font-size:13px;margin:14px 0 6px">Requirements</h4>
        <dl class="detail-list">
          <div><dt>Education</dt><dd>${escapeHtml(data.educationRequirements || titleCase(data.minEducation))}</dd></div>
          <div><dt>Experience</dt><dd>${escapeHtml(data.experienceRequirements || (data.minExperienceMonths ? `${data.minExperienceMonths}+ months` : 'Not provided'))}</dd></div>
          <div><dt>Salary</dt><dd>${data.salaryMin || data.salaryMax ? `${money(data.salaryMin, data.salaryCurrency) || '—'} – ${money(data.salaryMax, data.salaryCurrency) || '—'}` : 'Not provided'}</dd></div>
          <div><dt>Deadline</dt><dd>${data.deadline ? formatDate(data.deadline) : 'Not provided'}</dd></div>
          <div><dt>Source</dt><dd>${escapeHtml(data.sourceName || 'Not provided')}</dd></div>
          <div><dt>Last verified</dt><dd>${data.lastVerifiedAt ? formatDate(data.lastVerifiedAt) : 'Not verified'}</dd></div>
        </dl>
      </div>
      <div>
        <div class="panel" style="padding:16px">
          <h4 style="font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);margin-bottom:10px">Match breakdown</h4>
          ${breakdown.map(([key, value]) => `<div class="bar-item" style="margin-bottom:10px">
            <div class="top"><span>${escapeHtml(titleCase(key))}</span><span>${Math.round((value.ratio || 0) * 100)}%</span></div>
            <div class="progress"><span style="width:${Math.round((value.ratio || 0) * 100)}%"></span></div>
          </div>`).join('')}
        </div>
        <p class="match-explain">${escapeHtml(match.explanation)}</p>
        ${match.suggestion ? `<div class="notice notice--info mt-2">${icon('sparkles')}<span>${escapeHtml(match.suggestion)}</span></div>` : ''}
      </div>
    </div>`;

  const footer = `<div class="row" style="justify-content:flex-end;flex-wrap:wrap">
    ${data.applicationUrl ? `<a class="btn btn--ghost btn--sm" href="${escapeHtml(data.applicationUrl)}" target="_blank" rel="noopener noreferrer">${icon('external')} Official application</a>` : `<span class="badge">Application link not provided</span>`}
    <button class="btn btn--ghost btn--sm" id="modalSave">${icon('bookmark')} ${data.saved ? 'Saved' : 'Save job'}</button>
    <button class="btn btn--primary btn--sm" id="modalTrack">${icon('send')} Track application</button>
  </div>`;

  showModal({ title: data.title, subtitle: `${data.employmentType.replace('_', ' ')} · ${data.experienceLevel} level`, body, footer, wide: true, onMount: (element, close) => {
    element.querySelector('#modalSave').addEventListener('click', async () => {
      await toggleSaved('job', data.id, data.saved);
      close();
    });
    element.querySelector('#modalTrack').addEventListener('click', async () => {
      await trackOpportunity('job', data.id);
      close();
    });
  } });
}

async function showScholarshipDetail(id) {
  const data = await api.get(`/api/scholarships/${id}`);
  const match = data.match;
  const checks = Object.entries(match.checks || {});
  const iconFor = (status) => status === 'met' ? 'check' : status === 'failed' ? 'x' : 'info';
  const colorFor = (status) => status === 'met' ? 'icon-ok' : status === 'failed' ? 'icon-no' : 'icon-warn';

  const body = `
    <div class="row row--between mb-2" style="align-items:flex-start">
      <div>
        <div class="chips mb-1">${statusBadge(match.status)}${data.isDemo ? '<span class="badge badge--demo">Demo data</span>' : statusBadge(data.verificationStatus)}</div>
        <p class="small muted" style="margin:0">${escapeHtml(data.provider)} · ${escapeHtml(data.country || 'Country not provided')}</p>
      </div>
      <div class="match-badge ${match.eligible ? 'match-badge--good' : 'match-badge--mid'}" style="--v:${match.matchScore}"><span>${match.matchScore}%</span></div>
    </div>

    ${data.isDemo ? `<div class="notice notice--warning mb-2">${icon('alert')}<span>This is a labelled DEMO scholarship record. It is not a real funding programme.</span></div>` : ''}

    <div class="detail-grid">
      <div>
        <p class="small muted">${escapeHtml(data.description)}</p>
        <h4 style="font-size:13px;margin:14px 0 6px">Eligibility criteria</h4>
        ${checks.map(([key, check]) => `<div class="eligibility-row">
          <span class="k" style="text-transform:capitalize">${escapeHtml(key.replace(/([A-Z])/g, ' $1'))}</span>
          <span class="v">${icon(iconFor(check.status), colorFor(check.status))} ${escapeHtml(check.status === 'met' ? 'Met' : check.status === 'failed' ? 'Not met' : 'Unknown')}</span>
        </div>
        <p class="tiny muted" style="margin:2px 0 8px">${escapeHtml(check.detail)}</p>`).join('')}
      </div>
      <div>
        <dl class="detail-list">
          <div><dt>Degree level</dt><dd>${escapeHtml(titleCase(data.degreeLevel))}</dd></div>
          <div><dt>Funding</dt><dd>${escapeHtml(data.fundingCoverage || titleCase(data.fundingType))}</dd></div>
          <div><dt>Amount</dt><dd>${data.fundingAmount ? money(data.fundingAmount, data.fundingCurrency) : 'Not provided'}</dd></div>
          <div><dt>Minimum GPA</dt><dd>${data.minGpa != null ? `${data.minGpa}/${data.gpaScale || 4}` : 'Not specified'}</dd></div>
          <div><dt>Deadline</dt><dd>${data.deadline ? formatDate(data.deadline) : 'Not provided'}</dd></div>
          <div><dt>Required documents</dt><dd>${escapeHtml(data.requiredDocuments || 'Not provided')}</dd></div>
        </dl>
        <p class="match-explain mt-2">${escapeHtml(match.explanation)}</p>
        ${match.nextSteps?.length ? `<div class="notice notice--info mt-2">${icon('info')}<span>${match.nextSteps.map((s) => escapeHtml(s)).join(' ')}</span></div>` : ''}
      </div>
    </div>`;

  const footer = `<div class="row" style="justify-content:flex-end;flex-wrap:wrap">
    ${data.officialUrl ? `<a class="btn btn--ghost btn--sm" href="${escapeHtml(data.officialUrl)}" target="_blank" rel="noopener noreferrer">${icon('external')} Official page</a>` : `<span class="badge">Official link not provided</span>`}
    <button class="btn btn--ghost btn--sm" id="modalSaveSchol">${icon('bookmark')} ${data.saved ? 'Saved' : 'Save'}</button>
    <button class="btn btn--primary btn--sm" id="modalTrackSchol">${icon('send')} Track application</button>
  </div>`;

  showModal({ title: data.name, subtitle: `${titleCase(data.fundingType)} · ${titleCase(data.degreeLevel)}`, body, footer, wide: true, onMount: (element, close) => {
    element.querySelector('#modalSaveSchol').addEventListener('click', async () => {
      await toggleSaved('scholarship', data.id, data.saved);
      close();
    });
    element.querySelector('#modalTrackSchol').addEventListener('click', async () => {
      await trackOpportunity('scholarship', data.id);
      close();
    });
  } });
}

/* --- Job pages ------------------------------------------------------------ */
async function renderJobs() {
  const params = new URLSearchParams(location.hash.split('?')[1] || '');
  const query = new URLSearchParams();
  ['q', 'work_type', 'employment_type', 'location', 'page'].forEach((key) => {
    if (params.get(key)) query.set(key, params.get(key));
  });
  const data = await api.get(`/api/jobs?${query.toString()}`);

  $('#pageContent').innerHTML = `
    ${header({ title: 'Find jobs', subtitle: 'Listings are administrator-managed; demo records are clearly labelled.' })}
    <form class="filters-bar" id="jobFilters">
      <input class="input" name="q" placeholder="Search title, company or description" value="${escapeHtml(params.get('q') || '')}">
      <select class="select" name="work_type">
        <option value="">Any work type</option>
        ${['remote', 'onsite', 'hybrid'].map((v) => `<option value="${v}" ${params.get('work_type') === v ? 'selected' : ''}>${titleCase(v)}</option>`).join('')}
      </select>
      <select class="select" name="employment_type">
        <option value="">Any employment type</option>
        ${['full_time', 'part_time', 'internship', 'freelance', 'graduate'].map((v) => `<option value="${v}" ${params.get('employment_type') === v ? 'selected' : ''}>${titleCase(v)}</option>`).join('')}
      </select>
      <input class="input" name="location" placeholder="Location" value="${escapeHtml(params.get('location') || '')}">
      <button class="btn btn--primary btn--sm" type="submit" style="grid-column:1/-1;justify-self:start">${icon('filter')} Apply filters</button>
    </form>
    <p class="small muted mb-2">${data.pagination.total} open listing${data.pagination.total === 1 ? '' : 's'}</p>
    ${data.items.length ? `<div class="opp-grid">${data.items.map(jobCardHtml).join('')}</div>` : emptyState({
      title: 'No jobs match those filters',
      message: 'Try clearing the filters or check the demo dataset is enabled.',
      iconName: 'search'
    })}
    ${data.pagination.pages > 1 ? `<div class="row mt-3" style="justify-content:center;gap:8px">
      ${Array.from({ length: data.pagination.pages }).map((_, i) => `<button class="btn ${i + 1 === data.pagination.page ? 'btn--primary' : 'btn--ghost'} btn--xs" data-page="${i + 1}">${i + 1}</button>`).join('')}
    </div>` : ''}`;

  $('#jobFilters').addEventListener('submit', (event) => {
    event.preventDefault();
    const form = event.target;
    const next = new URLSearchParams();
    ['q', 'work_type', 'employment_type', 'location'].forEach((key) => {
      if (form.elements[key].value.trim()) next.set(key, form.elements[key].value.trim());
    });
    location.hash = `#/jobs?${next.toString()}`;
  });

  $$('[data-page]').forEach((button) => {
    button.addEventListener('click', () => {
      const next = new URLSearchParams(location.hash.split('?')[1] || '');
      next.set('page', button.dataset.page);
      location.hash = `#/jobs?${next.toString()}`;
    });
  });
}

async function renderJobRecommendations() {
  const data = await api.get('/api/jobs/recommendations');
  $('#pageContent').innerHTML = `
    ${header({
      title: 'Job recommendations',
      subtitle: 'Weighted against your skills, education, experience, goal and preferences.',
      actions: `<a class="btn btn--ghost btn--sm" href="#/jobs">${icon('search')} Browse all jobs</a>`
    })}
    <div class="grid-4 mb-3">
      ${statCard({ label: 'Evaluated', value: data.items.length, iconName: 'briefcase' })}
      ${statCard({ label: 'Meet mandatory requirements', value: data.counts.eligible, iconName: 'check' })}
      ${statCard({ label: 'Partially eligible', value: data.counts.partial, iconName: 'alert' })}
      ${statCard({ label: 'Missing mandatory', value: data.counts.notEligible, iconName: 'x' })}
    </div>
    <div class="notice mb-3">${icon('info')}<span>Required skills 40% · preferred 15% · education 15% · experience 10% · career goal 10% · location and work preference 10%. Mandatory requirements are checked separately from the score.</span></div>
    ${data.items.length ? `<div class="opp-grid">${data.items.map(jobCardHtml).join('')}</div>` : emptyState({
      title: 'No recommendations yet',
      message: 'Add skills and a career goal, then refresh.',
      actionLabel: 'Refresh recommendations',
      actionId: 'refreshJobs',
      iconName: 'sparkles'
    })}`;
  $('#refreshJobs')?.addEventListener('click', render);
}

/* --- Scholarship pages ---------------------------------------------------- */
async function renderScholarships() {
  const params = new URLSearchParams(location.hash.split('?')[1] || '');
  const query = new URLSearchParams();
  ['q', 'degree_level', 'funding_type', 'country', 'page'].forEach((key) => {
    if (params.get(key)) query.set(key, params.get(key));
  });
  const data = await api.get(`/api/scholarships?${query.toString()}`);

  $('#pageContent').innerHTML = `
    ${header({ title: 'Find scholarships', subtitle: 'Every record shows its eligibility screening and funding details where published.' })}
    <form class="filters-bar" id="scholarshipFilters">
      <input class="input" name="q" placeholder="Search scholarship or provider" value="${escapeHtml(params.get('q') || '')}">
      <select class="select" name="degree_level">
        <option value="">Any degree level</option>
        ${['undergraduate', 'masters', 'phd', 'any'].map((v) => `<option value="${v}" ${params.get('degree_level') === v ? 'selected' : ''}>${v === 'any' ? 'Any level' : titleCase(v)}</option>`).join('')}
      </select>
      <select class="select" name="funding_type">
        <option value="">Any funding</option>
        ${['fully_funded', 'partially_funded', 'tuition', 'stipend'].map((v) => `<option value="${v}" ${params.get('funding_type') === v ? 'selected' : ''}>${titleCase(v)}</option>`).join('')}
      </select>
      <input class="input" name="country" placeholder="Country" value="${escapeHtml(params.get('country') || '')}">
      <button class="btn btn--primary btn--sm" type="submit" style="grid-column:1/-1;justify-self:start">${icon('filter')} Apply filters</button>
    </form>
    <p class="small muted mb-2">${data.pagination.total} scholarship${data.pagination.total === 1 ? '' : 's'} listed</p>
    ${data.items.length ? `<div class="opp-grid">${data.items.map(scholarshipCardHtml).join('')}</div>` : emptyState({
      title: 'No scholarships match those filters',
      message: 'Clear the filters to see all available records.',
      iconName: 'award'
    })}`;

  $('#scholarshipFilters').addEventListener('submit', (event) => {
    event.preventDefault();
    const form = event.target;
    const next = new URLSearchParams();
    ['q', 'degree_level', 'funding_type', 'country'].forEach((key) => {
      if (form.elements[key].value.trim()) next.set(key, form.elements[key].value.trim());
    });
    location.hash = `#/scholarships?${next.toString()}`;
  });
}

async function renderScholarshipRecommendations() {
  const data = await api.get('/api/scholarships/recommendations');
  $('#pageContent').innerHTML = `
    ${header({
      title: 'Scholarship recommendations',
      subtitle: 'Screened against nationality, level, field, GPA, age, financial need and deadline.',
      actions: `<a class="btn btn--ghost btn--sm" href="#/scholarships">${icon('search')} Browse all</a>`
    })}
    <div class="grid-4 mb-3">
      ${statCard({ label: 'Screened', value: data.items.length, iconName: 'award' })}
      ${statCard({ label: 'Eligible or likely', value: data.counts.eligible, iconName: 'check' })}
      ${statCard({ label: 'Need more information', value: data.counts.needsInfo, iconName: 'info' })}
      ${statCard({ label: 'Ineligible / closed', value: data.counts.ineligible, iconName: 'x' })}
    </div>
    <div class="notice mb-3">${icon('info')}<span>This is an eligibility screening based on your profile — not an award decision. Always confirm requirements on the provider's official page.</span></div>
    ${data.items.length ? `<div class="opp-grid">${data.items.map(scholarshipCardHtml).join('')}</div>` : emptyState({
      title: 'No scholarships to screen',
      message: 'Add opportunities from the admin workspace or enable demo data.',
      iconName: 'award'
    })}`;
}

/* --- Saved ---------------------------------------------------------------- */
async function renderSaved() {
  const data = await api.get('/api/saved-opportunities');
  const items = data.items;

  $('#pageContent').innerHTML = `
    ${header({ title: 'Saved opportunities', subtitle: `${items.length} saved item${items.length === 1 ? '' : 's'} · deadlines shown where published` })}
    ${items.length ? `<div class="opp-grid">
      ${items.map((item) => `<div class="opp-card">
        <div class="opp-top">
          <div>
            <h3>${escapeHtml(item.opportunity.title)}</h3>
            <p class="org">${escapeHtml(item.opportunity.organization)}</p>
          </div>
          <div class="match-badge ${item.opportunity.matchScore >= 70 ? 'match-badge--good' : item.opportunity.matchScore >= 45 ? 'match-badge--mid' : 'match-badge--low'}" style="--v:${item.opportunity.matchScore}"><span>${item.opportunity.matchScore}%</span></div>
        </div>
        <div class="opp-badges">
          <span class="badge badge--sm">${escapeHtml(titleCase(item.type))}</span>
          ${item.opportunity.isDemo ? '<span class="badge badge--demo">Demo data</span>' : ''}
          ${item.opportunity.status === 'expired' || item.opportunity.status === 'closed' ? '<span class="badge badge--danger">Closed</span>' : ''}
        </div>
        <div class="opp-meta">
          <span>${icon('pin')} ${escapeHtml(item.opportunity.location || 'Not provided')}</span>
          <span>${icon('calendar')} ${item.opportunity.deadline ? formatDate(item.opportunity.deadline) : 'No deadline'}</span>
        </div>
        <div class="opp-meta"><span>${icon('award')} ${escapeHtml(item.opportunity.eligibility || 'Not evaluated')}</span></div>
        <div class="opp-foot">
          ${item.type === 'job' ? `<button class="btn btn--ghost btn--xs" data-action="job-detail" data-id="${item.opportunity.id}">${icon('eye')} Details</button>` : `<button class="btn btn--ghost btn--xs" data-action="schol-detail" data-id="${item.opportunity.id}">${icon('eye')} Details</button>`}
          <button class="btn btn--quiet btn--xs" data-remove-saved="${item.id}">${icon('trash')} Remove</button>
        </div>
      </div>`).join('')}
    </div>` : emptyState({
      title: 'Nothing saved yet',
      message: 'Save jobs and scholarships from the recommendation pages to keep them here.',
      actionLabel: 'Browse jobs',
      actionId: 'browseJobs',
      iconName: 'bookmark'
    })}`;

  $('#browseJobs')?.addEventListener('click', () => { location.hash = '#/jobs'; });
  $$('[data-remove-saved]').forEach((button) => {
    button.addEventListener('click', async () => {
      await api.del(`/api/saved-opportunities/${button.dataset.removeSaved}`);
      toast('Removed.', 'success');
      renderSaved();
    });
  });
}

/* --- Applications --------------------------------------------------------- */
async function renderApplications() {
  const data = await api.get('/api/applications');
  const statuses = ['interested', 'preparing', 'ready', 'applied', 'assessment', 'interview', 'accepted', 'rejected', 'withdrawn'];
  const overdue = data.items.filter((i) => i.overdue);

  $('#pageContent').innerHTML = `
    ${header({ title: 'My Applications', subtitle: `${data.items.length} tracked application${data.items.length === 1 ? '' : 's'}` })}
    ${overdue.length ? `<div class="notice notice--danger mb-3">${icon('alert')}<span>${overdue.length} application${overdue.length === 1 ? '' : 's'} passed the deadline without a final status.</span></div>` : ''}
    <div class="grid-4 mb-3">
      ${statCard({ label: 'Tracking', value: data.items.length, iconName: 'send' })}
      ${statCard({ label: 'Applied', value: (data.byStatus.applied || 0) + (data.byStatus.assessment || 0) + (data.byStatus.interview || 0), iconName: 'check' })}
      ${statCard({ label: 'Interviews', value: data.byStatus.interview || 0, iconName: 'users' })}
      ${statCard({ label: 'Outcomes', value: (data.byStatus.accepted || 0) + (data.byStatus.rejected || 0), iconName: 'award' })}
    </div>
    ${data.items.length ? `<div class="table-wrap"><table class="table">
      <thead><tr><th>Opportunity</th><th>Type</th><th>Deadline</th><th>Status</th><th>Updated</th><th></th></tr></thead>
      <tbody>${data.items.map((app) => `<tr>
        <td><strong>${escapeHtml(app.title)}</strong><div class="tiny muted">${escapeHtml(app.organization)}</div></td>
        <td><span class="badge badge--sm">${escapeHtml(titleCase(app.opportunity_type))}</span></td>
        <td>${app.deadline ? `${formatDate(app.deadline)}<div class="tiny ${app.overdue ? '' : 'muted'}" ${app.overdue ? 'style="color:var(--danger)"' : ''}>${app.overdue ? 'Overdue' : app.daysLeft != null ? `${app.daysLeft} days left` : ''}</div>` : '<span class="muted">Not set</span>'}</td>
        <td><select class="select" style="height:34px;font-size:12px" data-app-status="${app.id}">
          ${statuses.map((s) => `<option value="${s}" ${app.application_status === s ? 'selected' : ''}>${titleCase(s)}</option>`).join('')}
        </select></td>
        <td class="tiny muted">${timeAgo(app.updated_at)}</td>
        <td><button class="icon-btn icon-btn--danger" data-app-delete="${app.id}" aria-label="Delete">${icon('trash')}</button></td>
      </tr>`).join('')}</tbody>
    </table></div>` : emptyState({
      title: 'No applications tracked',
      message: 'Open a recommended job or scholarship and choose “Track” to start.',
      actionLabel: 'View recommendations',
      actionId: 'toRecommendations',
      iconName: 'send'
    })}`;

  $('#toRecommendations')?.addEventListener('click', () => { location.hash = '#/job-recommendations'; });

  $$('[data-app-status]').forEach((select) => {
    select.addEventListener('change', async () => {
      try {
        await api.put(`/api/applications/${select.dataset.appStatus}`, { application_status: select.value });
        toast('Application status updated.', 'success');
        renderApplications();
      } catch (error) {
        toast(error.message, 'error');
      }
    });
  });

  $$('[data-app-delete]').forEach((button) => {
    button.addEventListener('click', async () => {
      const ok = await confirmDialog({ title: 'Delete this application?', message: 'Tracking history for it will be removed.', confirmLabel: 'Delete' });
      if (!ok) return;
      await api.del(`/api/applications/${button.dataset.appDelete}`);
      renderApplications();
    });
  });
}

/* --- Export --------------------------------------------------------------- */
async function renderExport() {
  const data = await api.get('/api/portfolio');
  const portfolio = data.portfolio;

  $('#pageContent').innerHTML = `
    ${header({ title: 'PDF export', subtitle: 'Server-generated from your portfolio sections, evidence and achievements.' })}
    <div class="grid-main-side">
      <div class="panel">
        <div class="panel-head"><div><h3>Portfolio document</h3><p>A4 · professional layout · generated with PDFKit</p></div></div>
        ${portfolio ? `
          <dl class="detail-list mb-3">
            <div><dt>Portfolio</dt><dd>${escapeHtml(portfolio.portfolio_title)}</dd></div>
            <div><dt>Template</dt><dd>${escapeHtml(titleCase(portfolio.template_name))}</dd></div>
            <div><dt>Status</dt><dd>${portfolio.is_published ? 'Published' : 'Draft — PDF still available'}</dd></div>
            <div><dt>Public URL</dt><dd>${portfolio.is_published ? `<a href="/portfolio/${escapeHtml(portfolio.slug)}" target="_blank" rel="noopener">/portfolio/${escapeHtml(portfolio.slug)}</a>` : 'Not published'}</dd></div>
          </dl>
          <button class="btn btn--primary" id="downloadPdfNow">${icon('download')} Download portfolio PDF</button>
          <p class="tiny muted mt-2">The PDF includes visible sections only. Private documents are never embedded.</p>`
          : `<div class="notice notice--info">${icon('info')}<span>Create your portfolio first. <a href="#/portfolio">Go to portfolio</a></span></div>`}
      </div>
      <div class="panel">
        <div class="panel-head"><div><h3>Before exporting</h3><p>Checklist</p></div></div>
        <div class="action-list">
          <div class="action-item"><span class="ico">${icon('user')}</span><div><h4>Headline and summary</h4><p>Give reviewers context in the first lines.</p></div></div>
          <div class="action-item"><span class="ico">${icon('folder')}</span><div><h4>Projects with links</h4><p>GitHub or live demos make claims verifiable.</p></div></div>
          <div class="action-item"><span class="ico">${icon('zap')}</span><div><h4>Evidenced skills</h4><p>The PDF shows evidence strength for each skill.</p></div></div>
        </div>
        ${portfolio ? `<a class="btn btn--ghost btn--sm mt-2" href="/portfolio.html?preview=1&id=${portfolio.id}" target="_blank" rel="noopener">${icon('eye')} Preview portfolio</a>` : ''}
      </div>
    </div>`;

  $('#downloadPdfNow')?.addEventListener('click', async (event) => {
    const button = event.currentTarget;
    setButtonLoading(button, true);
    try {
      await downloadFile(`/api/portfolio/${portfolio.id}/pdf`, 'portfolio.pdf');
      toast('PDF generated.', 'success');
    } catch (error) {
      toast(error.message, 'error');
    } finally {
      setButtonLoading(button, false);
    }
  });
}

/* --- Notifications -------------------------------------------------------- */
async function renderNotifications() {
  const data = await api.get('/api/notifications');
  $('#pageContent').innerHTML = `
    ${header({
      title: 'Notifications',
      subtitle: `${data.unread} unread of ${data.items.length}`,
      actions: `<button class="btn btn--ghost btn--sm" id="markAll">${icon('check')} Mark all read</button>`
    })}
    ${data.items.length ? `<div class="panel">
      ${data.items.map((item) => `<div class="activity-item" style="padding:14px 0">
        <span class="dot" style="background:${item.is_read ? 'rgba(148,163,184,.4)' : 'var(--accent)'}"></span>
        <div class="grow">
          <p><strong>${escapeHtml(item.title)}</strong>${item.is_read ? '' : ' <span class="badge badge--accent badge--sm">New</span>'}</p>
          <span>${escapeHtml(item.message || '')} · ${timeAgo(item.created_at)}</span>
        </div>
        ${item.link ? `<a class="btn btn--quiet btn--xs" href="${escapeHtml(item.link)}" data-notif="${item.id}">Open</a>` : ''}
      </div>`).join('')}
    </div>` : emptyState({ title: 'No notifications', message: 'Updates about your portfolio and opportunities will appear here.', iconName: 'bell' })}`;

  $('#markAll')?.addEventListener('click', async () => {
    await api.put('/api/notifications/read-all', {});
    toast('All notifications marked as read.', 'success');
    refreshNotifications();
    renderNotifications();
  });

  $$('[data-notif]').forEach((link) => {
    link.addEventListener('click', () => {
      api.put(`/api/notifications/${link.dataset.notif}/read`, {}).catch(() => {});
      refreshNotifications();
    });
  });
}

/* --- Settings ------------------------------------------------------------- */
async function renderSettings() {
  $('#pageContent').innerHTML = `
    ${header({ title: 'Account settings', subtitle: 'Session, password and account information.' })}
    <div class="settings-grid">
      <div class="panel">
        <div class="panel-head"><div><h3>Change password</h3><p>Passwords are hashed with bcrypt; sessions survive a password change only for this device.</p></div></div>
        <form id="passwordForm" class="sp-form" novalidate>
          <div class="field"><label>Current password</label><input class="input" type="password" name="current_password" required autocomplete="current-password"></div>
          <div class="field"><label>New password</label><input class="input" type="password" name="new_password" required minlength="8" autocomplete="new-password"><span class="hint">At least 8 characters, including a letter and a number.</span></div>
          <div class="field"><label>Confirm new password</label><input class="input" type="password" name="confirm_password" required autocomplete="new-password"></div>
          <button class="btn btn--primary btn--sm" type="submit">Update password</button>
        </form>
      </div>

      <div class="col">
        <div class="panel">
          <div class="panel-head"><div><h3>Account</h3><p>Signed in with a secure session cookie.</p></div></div>
          <dl class="detail-list">
            <div><dt>Name</dt><dd>${escapeHtml(state.user.full_name)}</dd></div>
            <div><dt>Email</dt><dd>${escapeHtml(state.user.email)}</dd></div>
            <div><dt>Account type</dt><dd>${state.user.user_type === 'job_seeker' ? 'Job seeker' : 'Student'}</dd></div>
            <div><dt>Role</dt><dd>${state.user.role === 'admin' ? 'Administrator' : 'User'}</dd></div>
            <div><dt>Member since</dt><dd>${formatDate(state.user.created_at)}</dd></div>
            <div><dt>Last sign-in</dt><dd>${state.user.last_login ? timeAgo(state.user.last_login) : 'This session'}</dd></div>
          </dl>
          ${state.user.role === 'admin' ? `<a class="btn btn--ghost btn--sm mt-2" href="/admin">${icon('settings')} Open admin dashboard</a>` : ''}
        </div>

        <div class="panel">
          <div class="panel-head"><div><h3>Session</h3><p>Signing out destroys this session on the server.</p></div></div>
          <button class="btn btn--danger btn--sm" id="logoutBtn">${icon('logout')} Sign out</button>
        </div>
      </div>
    </div>`;

  $('#passwordForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.target;
    if (form.new_password.value !== form.confirm_password.value) {
      toast('New passwords do not match.', 'error');
      return;
    }
    const button = form.querySelector('button[type="submit"]');
    setButtonLoading(button, true);
    try {
      await api.put('/api/auth/password', {
        current_password: form.current_password.value,
        new_password: form.new_password.value
      });
      toast('Password updated.', 'success');
      form.reset();
    } catch (error) {
      toast(error.message, 'error');
    } finally {
      setButtonLoading(button, false);
    }
  });

  $('#logoutBtn').addEventListener('click', () => api.logout());
}

/* --- Shell events --------------------------------------------------------- */
$('#menuBtn').addEventListener('click', () => {
  $('#sidebar').classList.add('is-open');
  $('#sidebarScrim').classList.add('is-open');
});
$('#sidebarScrim').addEventListener('click', closeSidebar);

window.addEventListener('keydown', (event) => {
  if (event.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) {
    event.preventDefault();
    const input = document.querySelector('#jobFilters input[name="q"]');
    if (input) input.focus();
  }
});

init();
