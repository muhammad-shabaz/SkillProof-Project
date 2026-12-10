'use strict';

const mysql = require('mysql2/promise');
const config = require('./env');

const pool = mysql.createPool({
  host: config.db.host,
  port: config.db.port,
  user: config.db.user,
  password: config.db.password,
  database: config.db.database,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  charset: 'utf8mb4',
  decimalNumbers: true,
  dateStrings: true,
timezone: 'Z',
ssl: {
  ca: process.env.DB_SSL_CA,
  minVersion: 'TLSv1.2'
}
});

/** Run a parameterised query and return rows. */
async function query(sql, params = [], conn = pool) {
  const [rows] = await conn.query(sql, params);
  return rows;
}

/** Return the first row or null. */
async function one(sql, params = [], conn = pool) {
  const rows = await query(sql, params, conn);
  return rows.length ? rows[0] : null;
}

/** Run a function inside a transaction; rolls back on any thrown error. */
async function transaction(work) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await work(conn);
    await conn.commit();
    return result;
  } catch (err) {
    try { await conn.rollback(); } catch (_) { /* connection already gone */ }
    throw err;
  } finally {
    conn.release();
  }
}

async function healthCheck() {
  const conn = await pool.getConnection();
  try {
    await conn.ping();
    return true;
  } finally {
    conn.release();
  }
}

module.exports = { pool, query, one, transaction, healthCheck };
