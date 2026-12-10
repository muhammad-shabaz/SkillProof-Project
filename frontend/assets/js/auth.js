/* Authentication flows: login, registration, password reset. */

import { api } from './api.js';
import { $, $$, toast, icon } from './ui.js';

const params = new URLSearchParams(location.search);
const views = {
  login: $('#loginForm'),
  register: $('#registerForm'),
  forgot: $('#forgotForm'),
  reset: $('#resetForm')
};
const headings = {
  login: ['Welcome back', 'Sign in to continue building your evidence-backed portfolio.'],
  register: ['Create your account', 'Start with the basics — you will complete your profile in a guided wizard.'],
  forgot: ['Reset your password', 'We will generate a secure reset link for your account.'],
  reset: ['Choose a new password', 'Set a new password for your SkillProof account.']
};
let mode = 'login';

function setMode(next, { keepQuery = false } = {}) {
  if (!views[next]) next = 'login';
  mode = next;
  Object.entries(views).forEach(([key, form]) => form.classList.toggle('hidden', key !== next));
  $('#authTabs').classList.toggle('hidden', next === 'forgot' || next === 'reset');
  $$('.auth-tab').forEach((tab) => {
    const active = tab.dataset.mode === next;
    tab.classList.toggle('is-active', active);
    tab.setAttribute('aria-selected', String(active));
  });
  const [heading, sub] = headings[next];
  $('#authHeading').textContent = heading;
  $('#authSub').textContent = sub;

  const alt = $('#authAlt');
  if (next === 'login') alt.innerHTML = 'New to SkillProof? <a href="#" data-mode="register">Create a free account</a>';
  else if (next === 'register') alt.innerHTML = 'Already have an account? <a href="#" data-mode="login">Sign in</a>';
  else alt.innerHTML = '<a href="#" data-mode="login">Back to sign in</a>';

  if (!keepQuery) {
    const url = new URL(location.href);
    if (next === 'login') url.searchParams.delete('mode');
    else url.searchParams.set('mode', next);
    history.replaceState(null, '', url);
  }
  document.title = `${heading} · SkillProof`;
}

document.addEventListener('click', (event) => {
  const trigger = event.target.closest('[data-mode]');
  if (!trigger) return;
  event.preventDefault();
  setMode(trigger.dataset.mode);
});

$$('[data-toggle-password]').forEach((button) => {
  button.addEventListener('click', () => {
    const input = document.getElementById(button.dataset.togglePassword);
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    button.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    button.style.color = show ? 'var(--accent)' : '';
  });
});

function setLoading(button, loading) {
  button.classList.toggle('is-loading', loading);
  button.disabled = loading;
}

async function afterAuthRedirect() {
  const next = params.get('next');
  if (next && next.startsWith('/')) {
    location.href = next;
    return;
  }
  const session = await api.me();
  if (!session?.user) {
    location.href = '/dashboard';
    return;
  }
  location.href = session.profile?.completed ? '/dashboard' : '/onboarding';
}

/* Login ------------------------------------------------------------------- */
$('#loginForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = $('#loginSubmit');
  setLoading(button, true);
  try {
    await api.post('/api/auth/login', {
      email: $('#loginEmail').value.trim(),
      password: $('#loginPassword').value,
      remember_me: $('#rememberMe').checked
    });
    toast('Signed in successfully.', 'success');
    await afterAuthRedirect();
  } catch (error) {
    toast(error.message, 'error', 'Sign in failed');
    setLoading(button, false);
  }
});

/* Register ---------------------------------------------------------------- */
$('#registerForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const password = $('#regPassword').value;
  const confirm = $('#regConfirm').value;
  if (password !== confirm) {
    toast('Passwords do not match.', 'error', 'Check your password');
    return;
  }
  const button = $('#registerSubmit');
  setLoading(button, true);
  try {
    await api.post('/api/auth/register', {
      full_name: $('#regName').value.trim(),
      email: $('#regEmail').value.trim(),
      password,
      confirm_password: confirm,
      user_type: document.querySelector('input[name="user_type"]:checked').value,
      country: $('#regCountry').value.trim(),
      education_level: $('#regEducation').value,
      career_interest: $('#regInterest').value.trim()
    });
    toast('Account created. Let us build your profile.', 'success');
    location.href = '/onboarding';
  } catch (error) {
    toast(error.message, 'error', 'Registration failed');
    setLoading(button, false);
  }
});

/* Forgot ------------------------------------------------------------------ */
$('#forgotForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = event.submitter || event.target.querySelector('button[type="submit"]');
  setLoading(button, true);
  const result = $('#forgotResult');
  try {
    const data = await api.post('/api/auth/forgot-password', { email: $('#forgotEmail').value.trim() });
    result.innerHTML = `<div class="auth-note"><span>${icon('info')} ${data.message}</span></div>`;
    if (data.developmentResetUrl) {
      result.innerHTML += `<div class="auth-note auth-note--info" style="display:block">
        <div style="font-size:11px;letter-spacing:.08em;text-transform:uppercase;margin-bottom:4px">Development link</div>
        <a href="${data.developmentResetUrl}" style="word-break:break-all;font-size:11.5px">${data.developmentResetUrl}</a>
        <div style="font-size:11px;margin-top:6px;opacity:.8">Email delivery is not configured, so the link is shown only in development.</div>
      </div>`;
    }
  } catch (error) {
    toast(error.message, 'error');
  } finally {
    setLoading(button, false);
  }
});

/* Reset ------------------------------------------------------------------- */
$('#resetForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  if ($('#resetPassword').value !== $('#resetConfirm').value) {
    toast('Passwords do not match.', 'error');
    return;
  }
  const button = event.target.querySelector('button[type="submit"]');
  setLoading(button, true);
  try {
    await api.post('/api/auth/reset-password', {
      token: $('#resetToken').value,
      password: $('#resetPassword').value
    });
    toast('Password updated. Sign in with your new password.', 'success');
    setMode('login');
  } catch (error) {
    toast(error.message, 'error');
  } finally {
    setLoading(button, false);
  }
});

/* Bootstrap --------------------------------------------------------------- */
(async function init() {
  const requested = params.get('mode');
  if (requested === 'reset') {
    $('#resetToken').value = params.get('token') || '';
    if (!params.get('token')) {
      toast('This reset link is missing its token.', 'error');
      setMode('forgot');
    } else {
      setMode('reset');
    }
  } else if (requested === 'register' || requested === 'forgot') {
    setMode(requested);
  } else {
    setMode('login');
  }

  const session = await api.me();
  if (session?.user) {
    $('#authBanner').classList.remove('hidden');
    $('#authBanner').innerHTML = `<div class="auth-note auth-note--info">
      ${icon('info')}
      <span>You are signed in as <strong>${session.user.fullName}</strong>. <a href="/dashboard">Open dashboard</a> or sign in to another account below.</span>
    </div>`;
  }

  const config = await api.config();
  if (config.demoData) {
    $('#demoBox').classList.remove('hidden');
    $('#fillDemo').addEventListener('click', () => {
      setMode('login');
      $('#loginEmail').value = 'student@skillproof.demo';
      $('#loginPassword').value = 'Demo@12345';
      toast('Demo credentials filled. Press Sign in.', 'info');
    });
  }
})();
