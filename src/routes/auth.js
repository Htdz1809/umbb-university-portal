const express = require('express');
const bcrypt = require('bcryptjs');
const { rateLimit } = require('express-rate-limit');
const config = require('../config');
const { verifyCsrf, newToken } = require('../middleware/csrf');

function authRoutes() {
  const router = express.Router();

  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    skipSuccessfulRequests: true,
    message: { error: 'Too many failed login attempts. Please try again in 15 minutes.' },
  });

  router.get('/me', (req, res) => {
    res.json({
      authenticated: Boolean(req.session.user),
      user: req.session.user || null,
      csrfToken: req.session.csrfToken,
    });
  });

  router.post('/login', loginLimiter, async (req, res, next) => {
    try {
      const username = String(req.body.username || '');
      const password = String(req.body.password || '');

      if (!config.adminPasswordHash) {
        return res.status(503).json({ error: 'Admin login is not configured.' });
      }

      const goodUsername = username === config.adminUsername;
      const goodPassword = await bcrypt.compare(password, config.adminPasswordHash);

      if (!goodUsername || !goodPassword) {
        return res.status(401).json({ error: 'Invalid username or password.' });
      }

      req.session.regenerate((err) => {
        if (err) return next(err);

        req.session.user = { username: config.adminUsername };
        req.session.csrfToken = newToken();

        res.json({ ok: true, user: req.session.user, csrfToken: req.session.csrfToken });
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/logout', verifyCsrf, (req, res, next) => {
    req.session.destroy((err) => {
      if (err) return next(err);
      res.clearCookie('umbb.sid');
      res.json({ ok: true });
    });
  });

  return router;
}

module.exports = authRoutes;
