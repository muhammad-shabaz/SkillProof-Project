/* Central API client: CSRF handling, JSON envelopes, auth redirects. */

let csrfToken = null;
let configCache = null;

async function ensureCsrf(force = false) {
  if (csrfToken && !force) return csrfToken;
  const response = await fetch('/api/csrf', {
    credentials: 'same-origin',
    headers: { Accept: 'application/json' }
  });
  const payload = await response.json();
  csrfToken = payload?.data?.csrfToken || null;
  return csrfToken;
}

export class ApiError extends Error {
  constructor(message, status, fields) {
    super(message);
    this.status = status;
    this.fields = fields || null;
  }
}

async function request(path, options = {}) {
  const { method = 'GET', body, formData, retry = true, redirectOnAuth = true } = options;
  const headers = { Accept: 'application/json' };
  let payload;

  if (formData) {
    payload = formData;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  if (method !== 'GET' && method !== 'HEAD') {
    headers['x-csrf-token'] = await ensureCsrf();
  }

  let response;
  try {
    response = await fetch(path, { method, headers, body: payload, credentials: 'same-origin' });
  } catch (_) {
    throw new ApiError('Network error — check your connection and try again.', 0);
  }

  if (response.status === 403 && retry && method !== 'GET') {
    // CSRF or session token rotated (e.g. after login) — retry once.
    csrfToken = null;
    await ensureCsrf(true);
    return request(path, { ...options, retry: false });
  }

  if (response.status === 401 && redirectOnAuth && !location.pathname.endsWith('auth.html')) {
    const next = encodeURIComponent(location.pathname + location.hash);
    location.href = `/auth.html?next=${next}`;
    throw new ApiError('Please sign in to continue.', 401);
  }

  let data = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await response.json();
  }

  if (!response.ok) {
    const message = data?.error?.message || `Request failed (${response.status}).`;
    throw new ApiError(message, response.status, data?.error?.fields);
  }

  return data?.data !== undefined ? data.data : data;
}

export const api = {
  get: (path, options) => request(path, { ...options, method: 'GET' }),
  post: (path, body, options) => request(path, { ...options, method: 'POST', body }),
  put: (path, body, options) => request(path, { ...options, method: 'PUT', body }),
  del: (path, options) => request(path, { ...options, method: 'DELETE' }),
  upload: (path, formData, method = 'POST') => request(path, { method, formData }),
  async refreshCsrf() {
    csrfToken = null;
    return ensureCsrf(true);
  },
  async config() {
    if (configCache) return configCache;
    try {
      configCache = await request('/api/config', { redirectOnAuth: false });
    } catch (_) {
      configCache = { demoData: false };
    }
    return configCache;
  },
  async me() {
    try {
      return await request('/api/auth/me', { redirectOnAuth: false });
    } catch (_) {
      return { user: null };
    }
  },
  async logout() {
    await request('/api/auth/logout', { method: 'POST', redirectOnAuth: false });
    location.href = '/';
  }
};

/** Download an authenticated binary response (e.g. the portfolio PDF). */
export async function downloadFile(path, fallbackName) {
  const response = await fetch(path, { credentials: 'same-origin', headers: { Accept: 'application/pdf' } });
  if (!response.ok) {
    let message = 'The file could not be generated.';
    try {
      const payload = await response.json();
      message = payload?.error?.message || message;
    } catch (_) { /* not JSON */ }
    throw new ApiError(message, response.status);
  }
  const blob = await response.blob();
  const disposition = response.headers.get('content-disposition') || '';
  const match = disposition.match(/filename="([^"]+)"/);
  const name = match ? match[1] : fallbackName || 'skillproof-download';
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
