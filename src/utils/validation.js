const config = require('../config');

function textLength(value) {
  if (typeof value !== 'string') return 0;
  return value.trim().length;
}

function validateAnnouncement(body) {
  const errors = [];

  const title = textLength(body.title);
  const summary = textLength(body.summary);
  const text = textLength(body.body);

  if (title < 3 || title > 160) {
    errors.push('Title must be between 3 and 160 characters.');
  }
  if (summary < 10 || summary > 300) {
    errors.push('Summary must be between 10 and 300 characters.');
  }
  if (text < 10 || text > 10000) {
    errors.push('Body must be between 10 and 10,000 characters.');
  }
  if (!config.categories.includes(body.category)) {
    errors.push('Select a valid category.');
  }

  return errors;
}

module.exports = { validateAnnouncement };
