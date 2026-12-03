const path = require('path');
const bcrypt = require('bcryptjs');

const env = process.env;
const isProduction = env.NODE_ENV === 'production';

if (isProduction && !env.SESSION_SECRET) {
  throw new Error('SESSION_SECRET is required in production.');
}

let adminPasswordHash = '';
if (env.ADMIN_PASSWORD) {
  adminPasswordHash = bcrypt.hashSync(env.ADMIN_PASSWORD, 12);
} else {
  console.warn('ADMIN_PASSWORD is not set, admin login is disabled.');
}

module.exports = {
  rootDir: path.join(__dirname, '..'),
  isProduction: isProduction,
  port: env.PORT || 3001,
  databaseUrl: env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/university',
  sessionSecret: env.SESSION_SECRET || 'dev-secret',
  trustProxy: env.TRUST_PROXY === '1',
  adminUsername: env.ADMIN_USERNAME || 'admin',
  adminPasswordHash: adminPasswordHash,
  categories: ['News', 'Announcement', 'Event'],
};
