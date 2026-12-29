'use strict';

const express = require('express');
const { requireAuth, requireActiveLicense, fetchUserLicense } = require('../middleware/auth');

const router = express.Router();

// GET /api/license/status
router.get('/status', requireAuth, async (req, res, next) => {
  try {
    const license = await fetchUserLicense({ licenseId: req.user.licenseId, email: req.user.email });
    if (!license) {
      return res.json({
        ok: true,
        canAccessApp: false,
        license: null
      });
    }
    return res.json({
      ok: true,
      canAccessApp: license.status === 'active' && license.expires_at === null,
      license: {
        id: license.id,
        licenseKey: license.license_key,
        ownerEmail: license.owner_email,
        spouseEmail: license.spouse_email,
        licenseType: license.license_type,
        status: license.status,
        maxMembers: license.max_members,
        expiresAt: license.expires_at,
        activatedAt: license.activated_at
      }
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/license/access-check (protected by requireActiveLicense)
router.get('/access-check', requireAuth, requireActiveLicense, (req, res) => {
  return res.json({
    ok: true,
    access: 'granted',
    license: {
      id: req.license.id,
      licenseKey: req.license.license_key,
      status: req.license.status,
      licenseType: req.license.license_type,
      maxMembers: req.license.max_members,
      expiresAt: req.license.expires_at
    }
  });
});

module.exports = router;
