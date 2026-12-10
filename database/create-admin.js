'use strict';

/**
 * Create (or promote) a SkillProof administrator.
 *
 * Usage:
 *   npm run admin:create -- --email admin@example.com --password "StrongPass123" --name "Site Admin"
 *
 * Values may also come from ADMIN_EMAIL / ADMIN_PASSWORD / ADMIN_NAME in .env.
 * No administrator password is ever stored in source control.
 */
const bcrypt = require('bcryptjs');
const { pool, one, query } = require('../backend/config/db');

function arg(name, fallback) {
  const index = process.argv.indexOf(`--${name}`);
  if (index !== -1 && process.argv[index + 1]) return process.argv[index + 1];
  return fallback;
}

async function main() {
  const email = String(arg('email', process.env.ADMIN_EMAIL) || '').trim().toLowerCase();
  const password = String(arg('password', process.env.ADMIN_PASSWORD) || '');
  const name = String(arg('name', process.env.ADMIN_NAME) || 'SkillProof Administrator').trim();

  if (!/^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/.test(email)) {
    throw new Error('Provide a valid --email address.');
  }
  if (password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    throw new Error('Password must be at least 8 characters and contain a letter and a number.');
  }

  const existing = await one('SELECT id, role FROM users WHERE email = ?', [email]);
  const hash = await bcrypt.hash(password, 12);

  if (existing) {
    await query('UPDATE users SET password_hash = ?, role = ?, is_active = 1 WHERE id = ?', [hash, 'admin', existing.id]);
    console.log(`[skillproof] Promoted existing account ${email} (id ${existing.id}) to administrator.`);
  } else {
    await query(
      `INSERT INTO users (full_name, email, password_hash, role, user_type, is_active)
       VALUES (?, ?, ?, 'admin', 'job_seeker', 1)`,
      [name, email, hash]
    );
    console.log(`[skillproof] Administrator ${email} created.`);
  }

  await pool.end();
}

main().catch(async (err) => {
  console.error('[skillproof] Admin setup failed:', err.message);
  try { await pool.end(); } catch (_) { /* noop */ }
  process.exit(1);
});
