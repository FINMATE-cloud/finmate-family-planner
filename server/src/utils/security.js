'use strict';

const crypto = require('crypto');

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LEN = 64;

function hashPassword(password) {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16).toString('hex');
    crypto.scrypt(
      String(password),
      salt,
      KEY_LEN,
      { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P },
      (err, derivedKey) => {
        if (err) return reject(err);
        resolve(`scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt}$${derivedKey.toString('hex')}`);
      }
    );
  });
}

function verifyPassword(password, storedHash) {
  return new Promise((resolve) => {
    if (!storedHash || typeof storedHash !== 'string') return resolve(false);
    const parts = storedHash.split('$');
    if (parts.length !== 6 || parts[0] !== 'scrypt') return resolve(false);

    const N = Number(parts[1]);
    const r = Number(parts[2]);
    const p = Number(parts[3]);
    const salt = parts[4];
    const hashHex = parts[5];

    if (!N || !r || !p || !salt || !hashHex) return resolve(false);

    crypto.scrypt(String(password), salt, KEY_LEN, { N, r, p }, (err, derivedKey) => {
      if (err) return resolve(false);
      const expected = Buffer.from(hashHex, 'hex');
      if (expected.length !== derivedKey.length) return resolve(false);
      resolve(crypto.timingSafeEqual(expected, derivedKey));
    });
  });
}

function generateSessionToken() {
  return crypto.randomBytes(32).toString('base64url');
}

function hashToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken || '')).digest('hex');
}

function generateCsrfToken() {
  return crypto.randomBytes(24).toString('base64url');
}

function generateLicenseKey() {
  const hex = crypto.randomBytes(6).toString('hex').toUpperCase();
  return `FM-LT-${hex.slice(0, 4)}-${hex.slice(4, 8)}-${hex.slice(8, 12)}`;
}

function timingSafeEqualStr(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function normalizeUsername(username) {
  return String(username || '').trim().toLowerCase();
}

function isValidUsername(username) {
  const clean = normalizeUsername(username);
  return clean.length >= 3 && clean.length <= 32 && /^[a-z0-9._-]+$/.test(clean);
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function isValidEmail(email) {
  const clean = normalizeEmail(email);
  return clean.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean);
}

function validatePasswordStrength(password) {
  const pw = String(password || '');
  if (pw.length < 8) return { ok: false, error: 'Password minimal 8 karakter.' };
  if (pw.length > 128) return { ok: false, error: 'Password maksimal 128 karakter.' };
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) {
    return { ok: false, error: 'Password harus mengandung minimal 1 huruf dan 1 angka.' };
  }
  return { ok: true };
}

module.exports = {
  hashPassword,
  verifyPassword,
  generateSessionToken,
  hashToken,
  generateCsrfToken,
  generateLicenseKey,
  timingSafeEqualStr,
  normalizeUsername,
  isValidUsername,
  normalizeEmail,
  isValidEmail,
  validatePasswordStrength
};
