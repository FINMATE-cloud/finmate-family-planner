'use strict';

const express = require('express');
const { testConnection } = require('../db/pool');
const env = require('../config/env');

const router = express.Router();

// Lightweight API liveness check
router.get('/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'finmate-server',
    environment: env.nodeEnv,
    timestamp: new Date().toISOString()
  });
});

// Database readiness check (never leaks credentials)
router.get('/health/db', async (_req, res) => {
  try {
    const dbStatus = await testConnection();
    res.json({
      ok: true,
      service: 'finmate-server',
      database: dbStatus
    });
  } catch (err) {
    res.status(503).json({
      ok: false,
      service: 'finmate-server',
      database: {
        connected: false,
        code: err.code || 'DB_UNAVAILABLE',
        message: 'PostgreSQL tidak dapat dijangkau. Periksa service PostgreSQL dan file .env.'
      }
    });
  }
});

module.exports = router;
