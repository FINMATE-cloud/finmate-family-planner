'use strict';

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const env = require('./config/env');
const healthRoutes = require('./routes/health');
const authRoutes = require('./routes/auth');
const licenseRoutes = require('./routes/license');
const adminRoutes = require('./routes/admin');
const { router: workspaceRoutes } = require('./routes/workspace');
const invitationRoutes = require('./routes/invitations');

const app = express();

app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || env.corsOrigin.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Origin tidak diizinkan oleh CORS'));
    },
    credentials: true
  })
);
app.use(express.json({ limit: '2mb' }));

// Phase 1, 2 & 3 routes
app.use(healthRoutes);
app.use('/api', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/license', licenseRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/workspace', workspaceRoutes);
app.use('/api/invitations', invitationRoutes);

app.use((_req, res) => {
  res.status(404).json({ ok: false, error: 'Endpoint tidak ditemukan.' });
});

app.use((err, _req, res, _next) => {
  console.error('[FINMATE API Error]:', err.message);
  res.status(err.status || 500).json({
    ok: false,
    error: env.isProd ? 'Terjadi kesalahan pada server.' : err.message
  });
});

module.exports = app;
