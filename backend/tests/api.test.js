'use strict';

/**
 * Integration tests against a real MySQL/MariaDB database.
 * Requires: npm run db:migrate && npm run db:seed, and a running database.
 * The app is started on an ephemeral port; no external server is needed.
 */

const test = require('node:test');
const assert = require('node:assert/strict');

const app = require('../app');

let server;
let base;

function createClient() {
  let cookies = '';
  return async function request(path, { method = 'GET', body, csrf } = {}) {
    const headers = { Accept: 'application/json' };
    if (cookies) headers.Cookie = cookies;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (csrf) headers['x-csrf-token'] = csrf;

    const response = await fetch(`${base}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      redirect: 'manual'
    });

    const setCookies = typeof response.headers.getSetCookie === 'function'
      ? response.headers.getSetCookie()
      : (response.headers.get('set-cookie') ? [response.headers.get('set-cookie')] : []);
    if (setCookies.length) {
      const jar = new Map(cookies.split('; ').filter(Boolean).map((pair) => {
        const index = pair.indexOf('=');
        return [pair.slice(0, index), pair.slice(index + 1)];
      }));
      for (const cookie of setCookies) {
        const pair = cookie.split(';')[0];
        const index = pair.indexOf('=');
        jar.set(pair.slice(0, index), pair.slice(index + 1));
      }
      cookies = [...jar].map(([key, value]) => `${key}=${value}`).join('; ');
    }

    const contentType = response.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await response.json() : await response.text();
    return { status: response.status, data, headers: response.headers };
  };
}

async function csrfFor(client) {
  const response = await client('/api/csrf');
  assert.equal(response.status, 200);
  return response.data.data.csrfToken;
}

async function signIn(client, email, password) {
  const token = await csrfFor(client);
  return client('/api/auth/login', { method: 'POST', csrf: token, body: { email, password } });
}

test.before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      base = `http://127.0.0.1:${server.address().port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  if (app.sessionStore) await app.sessionStore.close();
  const { pool } = require('../config/db');
  await pool.end();
});

test('health check responds', async () => {
  const client = createClient();
  const response = await client('/api/health');
  assert.equal(response.status, 200);
});

test('private endpoints reject anonymous requests', async () => {
  const client = createClient();
  const response = await client('/api/dashboard/overview');
  assert.equal(response.status, 401);
});

test('state-changing requests require a CSRF token', async () => {
  const client = createClient();
  const response = await client('/api/auth/login', {
    method: 'POST',
    body: { email: 'student@skillproof.demo', password: 'Demo@12345' }
  });
  assert.equal(response.status, 403);
});

test('demo student can sign in and read their own dashboard', async () => {
  const client = createClient();
  const login = await signIn(client, 'student@skillproof.demo', 'Demo@12345');
  assert.equal(login.status, 200, JSON.stringify(login.data));
  assert.equal(login.data.data.user.email, 'student@skillproof.demo');
  assert.notEqual(login.data.data.user.role, 'admin');

  const me = await client('/api/auth/me');
  assert.equal(me.data.data.user.email, 'student@skillproof.demo');

  const overview = await client('/api/dashboard/overview');
  assert.equal(overview.status, 200);
  assert.equal(typeof overview.data.data.scores.completeness, 'number');
  assert.equal(typeof overview.data.data.scores.overall, 'number');
});

test('a student cannot access administrator endpoints', async () => {
  const client = createClient();
  await signIn(client, 'student@skillproof.demo', 'Demo@12345');
  const response = await client('/api/admin/dashboard');
  assert.equal(response.status, 403);
});

test('recommendation engines return explainable results', async () => {
  const client = createClient();
  await signIn(client, 'student@skillproof.demo', 'Demo@12345');

  const jobs = await client('/api/jobs/recommendations');
  assert.equal(jobs.status, 200);
  assert.ok(Array.isArray(jobs.data.data.items));
  for (const job of jobs.data.data.items.slice(0, 3)) {
    assert.equal(typeof job.match.matchScore, 'number');
    assert.ok(job.match.eligibility);
    assert.ok(job.match.explanation);
    assert.ok(job.match.breakdown);
  }

  const scholarships = await client('/api/scholarships/recommendations');
  assert.equal(scholarships.status, 200);
  assert.ok(Array.isArray(scholarships.data.data.items));
  for (const item of scholarships.data.data.items.slice(0, 3)) {
    assert.ok(item.match.status);
    assert.ok(item.match.explanation);
    assert.ok(item.match.checks);
  }
});

test('published portfolio is readable without authentication', async () => {
  const client = createClient();
  const response = await client('/api/public/portfolio/ayesha-khan');
  assert.equal(response.status, 200);
  const view = response.data.data;
  assert.equal(view.portfolio.isPublished, true);
  assert.equal(view.portfolio.visibility, 'public');
  assert.ok(view.person.name);
  assert.ok(Array.isArray(view.skills));
  assert.equal(view.person.email, undefined);
});

test('unpublished portfolio slugs are not exposed', async () => {
  const client = createClient();
  const response = await client('/api/public/portfolio/does-not-exist');
  assert.equal(response.status, 404);
});
