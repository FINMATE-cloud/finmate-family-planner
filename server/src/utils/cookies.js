'use strict';

const env = require('../config/env');

const SESSION_COOKIE = 'finmate_session';
const CSRF_COOKIE = 'finmate_csrf';

function parseCookies(header) {
  const out = {};
  if (!header || typeof header !== 'string') return out;
  header.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx === -1) return;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) out[key] = decodeURIComponent(val);
  });
  return out;
}

function serializeCookie(name, value, opts) {
  const o = opts || {};
  const parts = [`${name}=${encodeURIComponent(value)}`];
  parts.push(`Path=${o.path || '/'}`);
  if (o.domain) parts.push(`Domain=${o.domain}`);
  if (typeof o.maxAge === 'number') parts.push(`Max-Age=${Math.max(0, Math.floor(o.maxAge))}`);
  if (o.httpOnly) parts.push('HttpOnly');
  if (o.secure) parts.push('Secure');
  parts.push(`SameSite=${o.sameSite || 'Lax'}`);
  return parts.join('; ');
}

function getCookieSecurityOpts() {
  const sameSite = env.session.cookieSameSite === 'None' ? 'None' : 'Lax';
  const secure = env.isProd || sameSite === 'None';
  return { sameSite, secure, domain: env.session.cookieDomain };
}

function setSessionCookies(res, rawSessionToken, csrfToken) {
  const maxAgeSec = env.session.ttlHours * 3600;
  const sec = getCookieSecurityOpts();
  res.setHeader('Set-Cookie', [
    serializeCookie(SESSION_COOKIE, rawSessionToken, {
      httpOnly: true,
      secure: sec.secure,
      sameSite: sec.sameSite,
      domain: sec.domain,
      maxAge: maxAgeSec
    }),
    serializeCookie(CSRF_COOKIE, csrfToken, {
      httpOnly: false,
      secure: sec.secure,
      sameSite: sec.sameSite,
      domain: sec.domain,
      maxAge: maxAgeSec
    })
  ]);
}

function clearSessionCookies(res) {
  const sec = getCookieSecurityOpts();
  res.setHeader('Set-Cookie', [
    serializeCookie(SESSION_COOKIE, '', {
      httpOnly: true,
      secure: sec.secure,
      sameSite: sec.sameSite,
      domain: sec.domain,
      maxAge: 0
    }),
    serializeCookie(CSRF_COOKIE, '', {
      httpOnly: false,
      secure: sec.secure,
      sameSite: sec.sameSite,
      domain: sec.domain,
      maxAge: 0
    })
  ]);
}

module.exports = {
  SESSION_COOKIE,
  CSRF_COOKIE,
  parseCookies,
  setSessionCookies,
  clearSessionCookies
};
