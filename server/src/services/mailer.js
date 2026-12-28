'use strict';

const env = require('../config/env');
const templates = require('./email-templates');

// Optional test/dev hook so tests can inspect deliveries or simulate provider failure without real network calls
let customTransport = null;

function setCustomTransport(fn) {
  customTransport = typeof fn === 'function' ? fn : null;
}

function isResendConfigured() {
  return env.mail.provider === 'resend' && Boolean(env.mail.resendApiKey) && Boolean(env.mail.from);
}

async function sendEmail({ to, subject, html, text, category }) {
  const recipient = String(to || '').trim().toLowerCase();
  if (!recipient) {
    return { ok: false, error: 'Alamat email tujuan kosong.' };
  }

  // Test/dev injectable transport
  if (customTransport) {
    try {
      return await customTransport({ to: recipient, subject, html, text, category });
    } catch (err) {
      return { ok: false, error: err.message || 'Custom transport error' };
    }
  }

  // Safe default: NEVER send real emails until MAIL_PROVIDER=resend & RESEND_API_KEY are configured
  if (!isResendConfigured()) {
    return {
      ok: true,
      skipped: true,
      reason: 'MAIL_NOT_CONFIGURED',
      category: category || 'transactional'
    };
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.mail.resendApiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: env.mail.from,
        to: [recipient],
        subject,
        html,
        text
      })
    });

    let data = {};
    try { data = await res.json(); } catch (_) {}

    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: (data && data.message) || 'Resend API mengembalikan error.'
      };
    }

    return { ok: true, id: data.id || null };
  } catch (err) {
    return { ok: false, error: 'Gagal menghubungi layanan email Resend.' };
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
