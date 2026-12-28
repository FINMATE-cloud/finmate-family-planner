'use strict';

const { Pool } = require('pg');
const env = require('../config/env');

const poolConfig = env.db.connectionString
  ? {
      connectionString: env.db.connectionString,
      ssl: env.db.ssl ? { rejectUnauthorized: false } : false,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000
    }
  : {
      host: env.db.host,
      port: env.db.port,
      database: env.db.database,
      user: env.db.user,
      password: env.db.password,
      ssl: env.db.ssl ? { rejectUnauthorized: false } : false,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000
    };

const pool = new Pool(poolConfig);

pool.on('error', (err) => {
  console.error('[FINMATE DB] Unexpected idle client error:', err.message);
});

async function testConnection() {
  const start = Date.now();
  const res = await pool.query('SELECT NOW() AS server_time, current_database() AS database_name');
  return {
    connected: true,
    latencyMs: Date.now() - start,
    serverTime: res.rows[0].server_time,
    database: res.rows[0].database_name
  };
}

module.exports = {
  pool,
  testConnection
};
