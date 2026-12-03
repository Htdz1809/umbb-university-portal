const crypto = require('crypto');

function newToken() {
  return crypto.randomBytes(32).toString('hex');
}

function createCsrfToken(req, res, next) {
  if (!req.session.csrfToken) {
    req.session.csrfToken = newToken();
  }
  next();
}

function verifyCsrf(req, res, next) {
  const sent = req.get('x-csrf-token');
  const expected = req.session.csrfToken;

  if (!sent || sent !== expected) {
    return res.status(403).json({ error: 'Invalid or missing CSRF token. Reload the page and try again.' });
  }
  next();
}

module.exports = { newToken, createCsrfToken, verifyCsrf };
