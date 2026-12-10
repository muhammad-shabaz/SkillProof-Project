/* Shared UI helpers: icons, toasts, modals, formatting, form building. */

export const ICONS = {
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  user: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>',
  portfolio: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  zap: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  award: '<circle cx="12" cy="8" r="5"/><path d="m8.5 12.5-1 8L12 18l4.5 2.5-1-8"/>',
  book: '<path d="M4 19V5a2 2 0 0 1 2-2h13v18H6a2 2 0 0 0-2 2z"/><path d="M4 21a2 2 0 0 1 2-2h13"/>',
  briefcase: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2M2 13h20"/>',
  paperclip: '<path d="M21 9.5 12.5 18a5 5 0 0 1-7-7L14 2.5a3.5 3.5 0 0 1 5 5L10 16a2 2 0 0 1-3-3l7.5-7.5"/>',
  chart: '<path d="M3 20h18"/><path d="M6 16v-5M11 16V7M16 16v-3M21 16V5"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.4"/>',
  map: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3z"/><path d="M9 3v15M15 6v15"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  sparkles: '<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9z"/>',
  bookmark: '<path d="M19 21 12 16l-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
  send: '<path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4z"/>',
  layout: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/>',
  download: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>',
  bell: '<path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06A1.7 1.7 0 0 0 15 19.4a1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09A1.7 1.7 0 0 0 9 19.4a1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6h.09A1.7 1.7 0 0 0 10 3.05V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9v.09a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1z"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.1 2.1 0 0 1 3 3L12 15l-4 1 1-4z"/>',
  trash: '<path d="M3 6h18"/><path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M10 11v6M14 11v6"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>',
  check: '<path d="m5 13 4 4L19 7"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7L12.2 19"/>',
  arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  arrowLeft: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  alert: '<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.2 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.2a2 2 0 0 0-3.4 0z"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  external: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5"/>',
  upload: '<path d="M12 21V9"/><path d="m7 14 5-5 5 5"/><path d="M5 3h14"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 11h18"/>',
  mail: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="m2 7 10 7L22 7"/>',
  lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0z"/><circle cx="12" cy="10" r="3"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18 15 15 0 0 1 0-18z"/>',
  github: '<path d="M9 19c-4 1.5-4-2.5-6-3m12 5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12 12 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21"/>',
  linkedin: '<path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6z"/><rect x="2" y="9" width="4" height="12"/><circle cx="4" cy="4" r="2"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  building: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 21V9h6v12M3 9h18"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-2.6-6.4"/><path d="M21 3v6h-6"/>',
  filter: '<path d="M3 5h18l-7 8v6l-4 2v-8z"/>'
};

export function icon(name, className = '') {
  const path = ICONS[name] || ICONS.info;
  return `<svg class="${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
}

export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[char]));
}

export function titleCase(value) {
  return String(value || '').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export function formatDate(value, options = {}) {
  if (!value) return 'Not provided';
  const date = new Date(String(value).length <= 10 ? `${value}T00:00:00` : value);
  if (Number.isNaN(date.getTime())) return 'Not provided';
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', ...options });
}

export function monthYear(value) {
  if (!value) return 'Present';
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return 'Present';
  return date.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
}

export function timeAgo(value) {
  if (!value) return '';
  const then = new Date(String(value).replace(' ', 'T') + (String(value).includes('Z') ? '' : 'Z')).getTime();
  if (Number.isNaN(then)) return '';
  const diff = Math.max(0, Date.now() - then);
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return formatDate(value);
}

export function money(amount, currency) {
  if (amount == null) return null;
  const number = Number(amount);
  if (!Number.isFinite(number)) return null;
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency', currency: currency || 'USD', maximumFractionDigits: 0
    }).format(number);
  } catch (_) {
    return `${currency || ''} ${number.toLocaleString()}`;
  }
}

export function initials(name) {
  return String(name || '?').trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase();
}

export function scoreTone(score) {
  if (score >= 70) return 'success';
  if (score >= 45) return 'warning';
  return 'danger';
}

export function scoreBadgeClass(score) {
  if (score >= 70) return 'match-badge--good';
  if (score >= 45) return 'match-badge--mid';
  return 'match-badge--low';
}

/* --- Toasts -------------------------------------------------------------- */
const toastStack = () => {
  let stack = document.getElementById('toastStack');
  if (!stack) {
    stack = document.createElement('div');
    stack.id = 'toastStack';
    stack.className = 'toast-stack';
    stack.setAttribute('aria-live', 'polite');
    document.body.appendChild(stack);
  }
  return stack;
};

export function toast(message, type = 'info', title = null) {
  const stack = toastStack();
  const el = document.createElement('div');
  el.className = `toast toast--${type}`;
  const iconName = type === 'success' ? 'check' : type === 'error' ? 'alert' : type === 'warning' ? 'alert' : 'info';
  el.innerHTML = `${icon(iconName)}<div>${title ? `<strong>${escapeHtml(title)}</strong>` : ''}<p>${escapeHtml(message)}</p></div>`;
  stack.appendChild(el);
  setTimeout(() => {
    el.classList.add('is-leaving');
    setTimeout(() => el.remove(), 260);
  }, type === 'error' ? 6500 : 4200);
}

/* --- Modal --------------------------------------------------------------- */
let openModal = null;

export function showModal({ title, subtitle = '', body = '', wide = false, footer = '', onMount }) {
  closeModal();
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.innerHTML = `
    <div class="modal ${wide ? 'modal--wide' : ''}" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}">
      <div class="modal-head">
        <div><h3>${escapeHtml(title)}</h3>${subtitle ? `<p class="small muted" style="margin:0">${escapeHtml(subtitle)}</p>` : ''}</div>
        <button class="modal-close" type="button" aria-label="Close">${icon('x')}</button>
      </div>
      <div class="modal-body">${body}</div>
      ${footer ? `<div class="modal-body" style="padding-top:0">${footer}</div>` : ''}
    </div>`;
  document.body.appendChild(backdrop);
  document.body.classList.add('no-scroll');

  const close = () => closeModal(backdrop);
  backdrop.addEventListener('click', (event) => { if (event.target === backdrop) close(); });
  backdrop.querySelector('.modal-close').addEventListener('click', close);
  openModal = { backdrop, close };

  const keyHandler = (event) => {
    if (event.key === 'Escape') { close(); document.removeEventListener('keydown', keyHandler); }
  };
  document.addEventListener('keydown', keyHandler);

  if (onMount) onMount(backdrop, close);
  return { element: backdrop, close };
}

export function closeModal(specific = null) {
  const target = specific || openModal?.backdrop;
  if (!target) return;
  target.remove();
  document.body.classList.remove('no-scroll');
  openModal = null;
}

export function confirmDialog({ title = 'Are you sure?', message = '', confirmLabel = 'Confirm', danger = true }) {
  return new Promise((resolve) => {
    const { element } = showModal({
      title,
      body: `<p style="margin:0 0 6px;color:var(--muted-strong)">${escapeHtml(message)}</p>`,
      footer: `<div class="row" style="justify-content:flex-end">
        <button class="btn btn--ghost btn--sm" data-cancel>Cancel</button>
        <button class="btn ${danger ? 'btn--danger' : 'btn--primary'} btn--sm" data-confirm>${escapeHtml(confirmLabel)}</button>
      </div>`
    });
    element.querySelector('[data-cancel]').addEventListener('click', () => { closeModal(element); resolve(false); });
    element.querySelector('[data-confirm]').addEventListener('click', () => { closeModal(element); resolve(true); });
    element.addEventListener('click', (event) => { if (event.target === element) resolve(false); });
  });
}

/* --- Form building ------------------------------------------------------- */
function fieldHtml(field, value) {
  const id = `f-${field.name}`;
  const label = field.label || titleCase(field.name);
  const required = field.required ? 'required' : '';
  const span = field.span === 2 ? 'span-2' : '';
  const hint = field.hint ? `<span class="hint">${escapeHtml(field.hint)}</span>` : '';
  const error = `<span class="error-text" data-error-for="${field.name}"></span>`;
  const common = `id="${id}" name="${field.name}" ${required} ${field.disabled ? 'disabled' : ''}`;

  let control = '';
  if (field.type === 'textarea') {
    control = `<textarea class="textarea" ${common} placeholder="${escapeHtml(field.placeholder || '')}" rows="${field.rows || 4}">${escapeHtml(value ?? '')}</textarea>`;
  } else if (field.type === 'select') {
    const options = (field.options || []).map((opt) => {
      const optionValue = typeof opt === 'object' ? opt.value : opt;
      const optionLabel = typeof opt === 'object' ? opt.label : titleCase(opt);
      return `<option value="${escapeHtml(optionValue)}" ${String(value) === String(optionValue) ? 'selected' : ''}>${escapeHtml(optionLabel)}</option>`;
    }).join('');
    control = `<select class="select" ${common}>${field.emptyOption ? `<option value="">${escapeHtml(field.emptyOption)}</option>` : ''}${options}</select>`;
  } else if (field.type === 'checkbox') {
    return `<div class="field ${span}"><label class="checkbox"><input type="checkbox" name="${field.name}" ${value ? 'checked' : ''}> <span>${escapeHtml(label)}</span></label>${error}</div>`;
  } else {
    control = `<input class="input" type="${field.type || 'text'}" ${common} value="${escapeHtml(value ?? '')}" placeholder="${escapeHtml(field.placeholder || '')}" ${field.min !== undefined ? `min="${field.min}"` : ''} ${field.max !== undefined ? `max="${field.max}"` : ''} ${field.step !== undefined ? `step="${field.step}"` : ''}>`;
  }

  return `<div class="field ${span}" data-field="${field.name}">
    <label for="${id}">${escapeHtml(label)}${field.required ? ' *' : ''}</label>
    ${control}${hint}${error}
  </div>`;
}

/** Render a form from a field schema and return markup. */
export function formHtml(fields, values = {}) {
  return `<form class="sp-form" novalidate>${fields.map((f) => fieldHtml(f, values[f.name])).join('')}</form>`;
}

/** Build a modal form and call onSubmit with the collected values. */
export function openFormModal({ title, subtitle, fields, values = {}, submitLabel = 'Save', wide = false, onSubmit }) {
  const { element, close } = showModal({
    title,
    subtitle,
    wide,
    body: formHtml(fields, values),
    footer: `<div class="row" style="justify-content:flex-end">
      <button class="btn btn--ghost btn--sm" data-cancel>Cancel</button>
      <button class="btn btn--primary btn--sm" data-submit>${escapeHtml(submitLabel)}</button>
    </div>`
  });

  const form = element.querySelector('form');
  const submitBtn = element.querySelector('[data-submit]');
  element.querySelector('[data-cancel]').addEventListener('click', close);

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    submitBtn.click();
  });

  submitBtn.addEventListener('click', async () => {
    element.querySelectorAll('.error-text').forEach((e) => { e.textContent = ''; });
    element.querySelectorAll('.field').forEach((e) => e.classList.remove('has-error'));

    const data = {};
    for (const field of fields) {
      const input = form.elements[field.name];
      if (!input) continue;
      if (field.type === 'checkbox') data[field.name] = input.checked;
      else data[field.name] = input.value.trim();
    }

    submitBtn.classList.add('is-loading');
    submitBtn.disabled = true;
    try {
      await onSubmit(data);
      close();
    } catch (error) {
      if (error.fields) {
        for (const [name, message] of Object.entries(error.fields)) {
          const errorEl = element.querySelector(`[data-error-for="${name}"]`);
          const fieldEl = element.querySelector(`[data-field="${name}"]`);
          if (errorEl) errorEl.textContent = message;
          if (fieldEl) fieldEl.classList.add('has-error');
        }
        toast('Please correct the highlighted fields.', 'error');
      } else {
        toast(error.message || 'That action could not be completed.', 'error');
      }
    } finally {
      submitBtn.classList.remove('is-loading');
      submitBtn.disabled = false;
    }
  });

  return { element, close, form };
}

/* --- Misc ---------------------------------------------------------------- */
export function emptyState({ title, message, actionLabel, actionId, iconName = 'sparkles' }) {
  return `<div class="empty-state">
    <div class="icon-wrap">${icon(iconName)}</div>
    <h3>${escapeHtml(title)}</h3>
    <p>${escapeHtml(message)}</p>
    ${actionLabel ? `<button class="btn btn--primary btn--sm" id="${actionId || 'emptyAction'}">${escapeHtml(actionLabel)}</button>` : ''}
  </div>`;
}

export function skeletonBlock(lines = 3) {
  return `<div class="stack-sm">${Array.from({ length: lines }).map((_, i) =>
    `<div class="skeleton" style="height:14px;width:${90 - i * 12}%"></div>`).join('')}</div>`;
}

export function debounce(fn, wait = 300) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}

export function statusBadge(status) {
  const map = {
    eligible: ['badge--success', 'Eligible'],
    likely_eligible: ['badge--teal', 'Likely eligible'],
    partial: ['badge--warning', 'Partially meets'],
    not_eligible: ['badge--danger', 'Not eligible'],
    more_info_required: ['badge--warning', 'More info required'],
    deadline_passed: ['badge--danger', 'Deadline passed'],
    upcoming: ['badge--accent', 'Upcoming'],
    verified: ['badge--success', 'Verified'],
    demo: ['badge--demo', 'Demo data'],
    unverified: ['badge--warning', 'Unverified'],
    needs_recheck: ['badge--warning', 'Needs rechecking'],
    expired: ['badge--danger', 'Expired'],
    open: ['badge--success', 'Open'],
    closed: ['badge--danger', 'Closed']
  };
  const [cls, label] = map[status] || ['', titleCase(status)];
  return `<span class="badge ${cls}">${label}</span>`;
}
