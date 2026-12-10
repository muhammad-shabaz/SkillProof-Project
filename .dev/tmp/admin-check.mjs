const base = 'http://localhost:3000';
let cookies = '';

async function req(path, { method = 'GET', body, csrf } = {}) {
  const headers = { Accept: 'application/json' };
  if (cookies) headers.Cookie = cookies;
  if (body) headers['Content-Type'] = 'application/json';
  if (csrf) headers['x-csrf-token'] = csrf;
  const res = await fetch(base + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const set = res.headers.getSetCookie();
  if (set.length) {
    const jar = new Map(cookies.split('; ').filter(Boolean).map((p) => [p.slice(0, p.indexOf('=')), p.slice(p.indexOf('=') + 1)]));
    for (const c of set) { const pair = c.split(';')[0]; jar.set(pair.slice(0, pair.indexOf('=')), pair.slice(pair.indexOf('=') + 1)); }
    cookies = [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
  }
  const ct = res.headers.get('content-type') || '';
  return { status: res.status, data: ct.includes('json') ? await res.json() : await res.text() };
}

let csrf = (await req('/api/csrf')).data.data.csrfToken;
const login = await req('/api/auth/login', { method: 'POST', csrf, body: { email: 'admin@skillproof.local', password: 'Admin@12345' } });
console.log('login:', login.status, login.data.data.user.email);
csrf = (await req('/api/csrf')).data.data.csrfToken;

const created = await req('/api/admin/jobs', {
  method: 'POST',
  csrf,
  body: {
    title: 'Verification Test Role',
    company_name: 'Test Company',
    description: 'Temporary record created by an automated admin check.',
    work_type: 'remote',
    employment_type: 'full_time',
    experience_level: 'entry',
    min_education: 'none',
    min_experience_months: 0,
    verification_status: 'unverified',
    status: 'open',
    skills: [{ skill_name: 'React', requirement_type: 'required', is_mandatory: true, min_proficiency: 'intermediate' }]
  }
});
console.log('create:', created.status, 'id:', created.data?.data?.id, 'skills:', created.data?.data?.skills?.length);
const id = created.data.data.id;

const verifyAttempt = await req(`/api/admin/opportunities/${id}/verify`, { method: 'POST', csrf, body: { type: 'job' } });
console.log('verify-without-source:', verifyAttempt.status, verifyAttempt.data.error?.message);

const updated = await req(`/api/admin/jobs/${id}`, {
  method: 'PUT',
  csrf,
  body: {
    title: 'Verification Test Role',
    company_name: 'Test Company',
    description: 'Temporary record created by an automated admin check.',
    work_type: 'remote',
    employment_type: 'full_time',
    experience_level: 'entry',
    min_education: 'none',
    min_experience_months: 0,
    verification_status: 'unverified',
    status: 'open',
    source_url: 'https://example.com/jobs/verification-test',
    deadline: '2099-12-31',
    skills: [{ skill_name: 'React', requirement_type: 'required', is_mandatory: true, min_proficiency: 'intermediate' }]
  }
});
console.log('update-with-source:', updated.status);

const verified = await req(`/api/admin/opportunities/${id}/verify`, { method: 'POST', csrf, body: { type: 'job' } });
console.log('verify:', verified.status, 'status:', verified.data?.data?.verification_status, 'demo:', verified.data?.data?.is_demo);

const audit = await req('/api/admin/audit-log');
console.log('audit entries:', audit.data.data.items.length, audit.data.data.items[0]?.action);

const removed = await req(`/api/admin/jobs/${id}`, { method: 'DELETE', csrf });
console.log('delete:', removed.status, removed.data.data.deleted);
