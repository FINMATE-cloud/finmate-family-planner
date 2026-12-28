'use strict';

const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

function parseBool(val, fallback) {
  if (val === undefined || val === null || val === '') return fallback;
  return String(val).toLowerCase() === 'true' || val === '1';
}

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  port: Number(process.env.PORT) || 4000,
  corsOrigin: (process.env.CORS_ORIGIN || 'http://localhost:5500')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  db: {
    connectionString: (process.env.DATABASE_URL || '').trim() || undefined,
    host: process.env.PGHOST || '127.0.0.1',
    port: Number(process.env.PGPORT) || 5432,
    database: process.env.PGDATABASE || 'finmate',
    user: process.env.PGUSER || 'postgres',
    password: process.env.PGPASSWORD || '',
    ssl: parseBool(process.env.PGSSL, false)
  },
  session: {
    secret: process.env.SESSION_SECRET || '',
    ttlHours: Number(process.env.SESSION_TTL_HOURS) || 168,
    cookieSameSite: process.env.COOKIE_SAMESITE || 'Lax',
    cookieDomain: (process.env.COOKIE_DOMAIN || '').trim() || undefined
  },
  auth: {
    requireEmailVerification: parseBool(process.env.REQUIRE_EMAIL_VERIFICATION, true),
    emailVerifyTtlHours: Number(process.env.EMAIL_VERIFY_TTL_HOURS) || 24,
    passwordResetTtlMinutes: Number(process.env.PASSWORD_RESET_TTL_MINUTES) || 60
  },
  mail: {
    provider: (process.env.MAIL_PROVIDER || 'none').trim().toLowerCase(), // none | resend
    resendApiKey: (process.env.RESEND_API_KEY || '').trim(),
    from: (process.env.MAIL_FROM || 'FINMATE <no-reply@domain-anda.com>').trim(),
    supportContact: (process.env.MAIL_SUPPORT_CONTACT || 'support@domain-anda.com').trim(),
    appBaseUrl: (process.env.APP_BASE_URL || 'http://localhost:5500').replace(/\/+$/, '')
  }
};

module.exports = env;
