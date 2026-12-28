'use strict';

const env = require('./config/env');
const app = require('./app');
const { pool } = require('./db/pool');

const HOST = '0.0.0.0';
const server = app.listen(env.port, HOST, () => {
  console.log(`[FINMATE Server] Running on http://${HOST}:${env.port} (${env.nodeEnv})`);
});

async function shutdown(signal) {
  console.log(`[FINMATE Server] Received ${signal}, shutting down...`);
  server.close(async () => {
    try {
      await pool.end();
    } catch (_) {}
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
