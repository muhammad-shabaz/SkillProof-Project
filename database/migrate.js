'use strict';

const fs = require('fs/promises');
const path = require('path');
const mysql = require('mysql2/promise');
const config = require('../backend/config/env');
const { ensureDir } = require('../backend/utils/files');

async function run() {
  const schemaPath = path.join(__dirname, 'schema.sql');
  const sql = await fs.readFile(schemaPath, 'utf8');

  const admin = await mysql.createConnection({
    host: config.db.host,
    port: config.db.port,
    user: config.db.user,
    password: config.db.password,
    multipleStatements: false
  });

  try {
    await admin.query(
      `CREATE DATABASE IF NOT EXISTS \`${config.db.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
    await admin.changeUser({ database: config.db.database });

    // Strip whole-line SQL comments first: statements are preceded by comment
    // blocks, and prefix filtering would silently skip those tables.
    const withoutComments = sql.replace(/^\s*--.*$/gm, '');
    const statements = withoutComments
      .split(/;\s*(?:\n|$)/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    let executed = 0;
    for (const statement of statements) {
      if (!statement) continue;
      await admin.query(statement);
      executed += 1;
    }

    await ensureDir(path.join(config.uploadsDir));
    await ensureDir(path.join(config.reportsDir));
    console.log(`[skillproof] Schema applied to \`${config.db.database}\` (${executed} statements).`);
  } finally {
    await admin.end();
  }
}

run().catch((err) => {
  console.error('[skillproof] Migration failed:', err.message);
  process.exit(1);
});
