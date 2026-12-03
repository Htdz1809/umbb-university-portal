const fs = require('fs');
const path = require('path');
const express = require('express');
const session = require('express-session');
const PgSession = require('connect-pg-simple')(session);
const helmet = require('helmet');

const config = require('./config');
const defaultDb = require('./db');
const publicRoutes = require('./routes/public');
const authRoutes = require('./routes/auth');
const adminRoutes = require('./routes/admin');
const { createCsrfToken } = require('./middleware/csrf');
const { notFound, errorHandler } = require('./middleware/errors');

function createApp(options = {}) {
  const db = options.db || defaultDb;
  const app = express();

  if (config.trustProxy) {
    app.set('trust proxy', 1);
  }

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          imgSrc: ["'self'", 'data:', 'https:'],
          upgradeInsecureRequests: null,
        },
      },
    })
  );

  app.get('/healthz', async (req, res) => {
    try {
      await db.query('SELECT 1');
      res.json({ status: 'ok', database: 'up' });
    } catch (err) {
      res.status(503).json({ status: 'error', database: 'down' });
    }
  });

  app.use(express.json());
  app.use(express.static(path.join(config.rootDir, 'public')));

  let store = options.sessionStore;
  if (!store) {
    store = new PgSession({ pool: db.pool, createTableIfMissing: true });
  }

  app.use(
    session({
      store: store,
      name: 'umbb.sid',
      secret: config.sessionSecret,
      resave: false,
      saveUninitialized: false,
      cookie: {
        httpOnly: true,
        sameSite: 'lax',
        secure: 'auto',
        maxAge: 8 * 60 * 60 * 1000,
      },
    })
  );

  app.use('/api', createCsrfToken);
  app.use('/api', publicRoutes(db));
  app.use('/api/auth', authRoutes());
  app.use('/api/admin', adminRoutes(db));
  app.use('/api', notFound);

  const clientDist = path.join(config.rootDir, 'client', 'dist');
  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get('/{*any}', (req, res) => {
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
