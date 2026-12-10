'use strict';

const app = require('./app');
const config = require('./config/env');
const { pool, healthCheck } = require('./config/db');

async function start() {
  try {
    await healthCheck();
  } catch (err) {
    console.error('[skillproof] Cannot connect to MySQL:', err.message);
    console.error(`[skillproof] Check DB_* settings in .env (host ${config.db.host}:${config.db.port}, database ${config.db.database}).`);
    process.exit(1);
  }

  const server = app.listen(config.port, '127.0.0.1', () => {
    console.log(`[skillproof] Running at http://localhost:${config.port} (${config.env})`);
  });

  const shutdown = async (signal) => {
    console.log(`\n[skillproof] ${signal} received — shutting down.`);
    server.close(async () => {
      try { await pool.end(); } catch (_) { /* noop */ }
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start();
