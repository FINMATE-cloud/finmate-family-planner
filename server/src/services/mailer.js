'use strict';

const { Resend } = require('resend');
const env = require('../config/env');
const templates = require('./email-templates');

// Optional test/dev hook so tests can inspect deliveries or simulate provider failure without real network calls
let customTransport = null;
let cachedClient = null;
let cachedApiKey = '';

function setCustomTransport(fn) {
  customTransport = typeof fn === 'function' ? fn : null;
}

function isResendConfigured() {
  return env.mail.provider === 'resend' && Boolean(env.mail.resendApiKey) && Boolean(env.mail.from);
}

function getResendClient() {
  if (!isResendConfigured()) return null;
  if (!cachedClient || cachedApiKey !== env.mail.resendApiKey) {
    cachedClient = new Resend(env.mail.resendApiKey);
    cachedApiKey = env.mail.resendApiKey;
  }
  return cachedClient;
}

function sanitizeMailError(errOrMessage) {
  const raw = typeof errOrMessage === 'string'
    ? errOrMessage
    : (errOrMessage && errOrMessage.message) || 'Terjadi kesalahan pada layanan email.';
  // Strip any accidental key/token patterns before logging
  return String(raw)
    .replace(/re_[A-Za-z0-9_]+/g, '[REDACTED_KEY]')
    .replace(/token=[A-Za-z0-9%_-]+/gi, 'token=[REDACTED]')
    .slice(0, 200);
}

async function sendEmail({ to, subject, html, text, category }) {
  const recipient = String(to || '').trim().toLowerCase();
  const safeCategory = category || 'transactional';
  if (!recipient) {
    return { ok: false, error: 'Alamat email tujuan kosong.' };
  }

  // Test/dev injectable transport
  if (customTransport) {
    try {
      return await customTransport({ to: recipient, subject, html, text, category: safeCategory });
    } catch (err) {
      return { ok: false, error: sanitizeMailError(err) };
    }
  }

  // Safe default: NEVER send real emails until MAIL_PROVIDER=resend & RESEND_API_KEY & MAIL_FROM are configured
  if (!isResendConfigured()) {
    return {
      ok: true,
      skipped: true,
      reason: 'MAIL_NOT_CONFIGURED',
      category: safeCategory
    };
  }

  const client = getResendClient();
  if (!client) {
    return {
      ok: true,
      skipped: true,
      reason: 'MAIL_NOT_CONFIGURED',
      category: safeCategory
    };
  }

  try {
    const response = await client.emails.send({
      from: env.mail.from,
      to: [recipient],
      subject,
      html,
      text
    });

    if (response && response.error) {
      const errName = response.error.name || 'ResendError';
      const errMsg = sanitizeMailError(response.error.message || 'Resend API mengembalikan error.');
      console.error(`[FINMATE Mailer] Delivery failed (category=${safeCategory}, type=${errName}): ${errMsg}`);
      return {
        ok: false,
        error: 'Gagal mengirim email melalui layanan email. Silakan coba lagi nanti.'
      };
    }

    const emailId = (response && response.data && response.data.id) || (response && response.id) || null;
    return { ok: true, id: emailId };
  } catch (err) {
    const errName = (err && err.name) || 'NetworkError';
    console.error(`[FINMATE Mailer] Exception (category=${safeCategory}, type=${errName}): ${sanitizeMailError(err)}`);
    return {
      ok: false,
      error: 'Layanan email sedang tidak tersedia. Silakan coba lagi nanti.'
    };
  }
}

async function sendEmailVerification({ to, displayName, rawToken }) {
  const verifyUrl = `${env.mail.appBaseUrl}/#/verify-email?token=${encodeURIComponent(rawToken)}`;
  const tpl = templates.emailVerificationTemplate({
    displayName,
    verifyUrl,
    expiresHours: env.auth.emailVerifyTtlHours,
    supportContact: env.mail.supportContact
  });
  return sendEmail({ to, ...tpl, category: 'email_verification' });
}

async function sendPasswordReset({ to, displayName, rawToken }) {
  const resetUrl = `${env.mail.appBaseUrl}/#/reset-password?token=${encodeURIComponent(rawToken)}`;
  const tpl = templates.passwordResetTemplate({
    displayName,
    resetUrl,
    expiresMinutes: env.auth.passwordResetTtlMinutes,
    supportContact: env.mail.supportContact
  });
  return sendEmail({ to, ...tpl, category: 'password_reset' });
}

async function sendCoupleInvitation({ to, inviterName, familyName, inviteCode, invitedRole }) {
  const acceptUrl = `${env.mail.appBaseUrl}/#/accept-invite`;
  const tpl = templates.coupleInvitationTemplate({
    inviterName,
    familyName,
    inviteCode,
    invitedRole,
    acceptUrl,
    expiresDays: 7,
    supportContact: env.mail.supportContact
  });
  return sendEmail({ to, ...tpl, category: 'couple_invitation' });
}

async function sendLicenseNotification({ to, displayName, status, licenseKey }) {
  if (!['active', 'suspended', 'revoked'].includes(status)) {
    return { ok: true, skipped: true };
  }
  const tpl = templates.licenseNotificationTemplate({
    displayName,
    status,
    licenseKey,
    appUrl: env.mail.appBaseUrl,
    supportContact: env.mail.supportContact
  });
  return sendEmail({ to, ...tpl, category: `license_${status}` });
}

module.exports = {
  setCustomTransport,
  isResendConfigured,
  sendEmail,
  sendEmailVerification,
  sendPasswordReset,
  sendCoupleInvitation,
  sendLicenseNotification
};
