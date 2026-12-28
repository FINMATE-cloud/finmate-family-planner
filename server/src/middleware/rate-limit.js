'use strict';

function createRateLimiter(options) {
  const windowMs = (options && options.windowMs) || 15 * 60 * 1000;
  const max = (options && options.max) || 10;
  const buckets = new Map();

  return function rateLimitMiddleware(req, res, next) {
    const now = Date.now();
    const ip = req.ip || (req.socket && req.socket.remoteAddress) || 'unknown';
    const email = req.body && req.body.email ? String(req.body.email).trim().toLowerCase() : '';
    const key = `${ip}::${email}`;

    let entry = buckets.get(key);
    if (!entry || now > entry.resetAt) {
      entry = { count: 0, resetAt: now + windowMs };
      buckets.set(key, entry);
    }

    entry.count += 1;

    if (buckets.size > 5000) {
      for (const [k, v] of buckets.entries()) {
        if (now > v.resetAt) buckets.delete(k);
      }
    }

    if (entry.count > max) {
      const retrySec = Math.ceil((entry.resetAt - now) / 1000);
      res.setHeader('Retry-After', String(Math.max(1, retrySec)));
      return res.status(429).json({
        ok: false,
        error: 'Terlalu banyak percobaan. Silakan coba lagi beberapa saat lagi.'
      });
    }

    return next();
  };
}

module.exports = { createRateLimiter };
