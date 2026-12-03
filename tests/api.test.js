process.env.NODE_ENV = 'test';
process.env.ADMIN_USERNAME = 'admin';
process.env.ADMIN_PASSWORD = 'correct-horse-battery-staple';
process.env.SESSION_SECRET = 'test-session-secret-only';
process.env.TRUST_PROXY = '0';

const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const session = require('express-session');

const fs = require('fs');

const { createApp } = require('../src/app');
const { uploadsDir } = require('../src/utils/upload');

const publishedAt = new Date('2026-11-12T09:00:00Z');

const announcement = {
  id: 1,
  title: 'Autumn 2026 enrolment now open',
  summary: 'Applications for undergraduate and postgraduate programmes are open.',
  body: 'Full announcement body for testing.',
  category: 'Announcement',
  image_url: null,
  is_published: true,
  published_at: publishedAt,
  updated_at: publishedAt,
};

const department = {
  id: 1,
  name: 'Faculty of Sciences',
  description: 'Six departments covering mathematics, physics, chemistry, computer science and biology.',
  head_of_department: 'Abdelhakim DAOUI, Dean',
  contact_email: 'a.daoui@univ-boumerdes.dz',
};

function createFakeDb() {
  return {
    query: async (text, params = []) => {
      const sql = String(text).replace(/\s+/g, ' ').trim();

      if (sql === 'SELECT 1') return { rows: [{ ok: 1 }] };

      if (sql.startsWith('SELECT COUNT(*)::int AS count FROM departments')) {
        return { rows: [{ count: 8 }] };
      }

      if (
        sql.startsWith(
          'SELECT COUNT(*)::int AS count FROM announcements WHERE is_published = TRUE'
        )
      ) {
        return { rows: [{ count: 1 }] };
      }

      if (sql.includes('LIMIT 3') && sql.includes('FROM announcements')) {
        return { rows: [announcement] };
      }

      if (sql.includes('ORDER BY updated_at')) {
        return { rows: [announcement] };
      }

      if (sql.includes('COUNT(*) FILTER')) {
        return { rows: [{ total: 1, published: 1, drafts: 0 }] };
      }

      if (sql.includes('FROM departments ORDER BY name')) {
        return { rows: [department] };
      }

      if (sql.includes('WHERE id = $1 AND is_published = TRUE')) {
        return { rows: [announcement] };
      }

      if (sql.includes('FROM announcements WHERE id = $1')) {
        return { rows: [announcement] };
      }

      if (sql.includes('FROM announcements') && sql.includes('is_published = TRUE')) {
        return { rows: [announcement] };
      }

      if (sql.startsWith('INSERT INTO announcements')) {
        return { rows: [{ id: 42 }] };
      }

      if (sql.startsWith('UPDATE announcements')) {
        return { rows: [{ id: 1 }] };
      }

      if (sql.startsWith('DELETE FROM announcements')) {
        return { rows: [{ id: 1 }] };
      }

      return { rows: [] };
    },
  };
}

function recordingDb() {
  const db = createFakeDb();
  const calls = [];
  const original = db.query;
  db.query = async (text, params = []) => {
    calls.push({ sql: String(text).replace(/\s+/g, ' ').trim(), params });
    return original(text, params);
  };
  return { db, calls };
}

async function loginAgent(app) {
  const agent = request.agent(app);
  const res = await agent
    .post('/api/auth/login')
    .send({ username: 'admin', password: 'correct-horse-battery-staple' })
    .expect(200);
  return { agent, csrf: res.body.csrfToken };
}

function announcementForm(req) {
  return req
    .field('title', 'Library opening hours')
    .field('category', 'News')
    .field('summary', 'The central library extends its opening hours.')
    .field('body', 'The central library is now open until 22:00 on weekdays.')
    .field('is_published', 'true');
}

const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);

function buildTestApp() {
  const store = new session.MemoryStore();
  const db = createFakeDb();
  const app = createApp({ db, sessionStore: store });
  return { app, db };
}

test('API: /api/home returns recent announcements and stats', async () => {
  const { app } = buildTestApp();
  const res = await request(app).get('/api/home').expect(200);

  assert.equal(res.body.recentAnnouncements.length, 1);
  assert.equal(res.body.stats.departments, 8);
  assert.equal(res.body.stats.announcements, 1);
});

test('API: /api/departments returns department list', async () => {
  const { app } = buildTestApp();
  const res = await request(app).get('/api/departments').expect(200);

  assert.equal(res.body.departments.length, 1);
  assert.equal(res.body.departments[0].name, 'Faculty of Sciences');
});

test('API: /api/news returns announcements list and filters', async () => {
  const { app } = buildTestApp();
  const res = await request(app).get('/api/news?category=Announcement').expect(200);

  assert.equal(res.body.announcements.length, 1);
  assert.equal(res.body.selectedCategory, 'Announcement');
});

test('API: /api/news/:id returns announcement detail', async () => {
  const { app } = buildTestApp();
  const res = await request(app).get('/api/news/1').expect(200);

  assert.equal(res.body.announcement.id, 1);
  assert.equal(res.body.announcement.title, 'Autumn 2026 enrolment now open');
});

test('API: /api/auth/me reports unauthenticated visitor', async () => {
  const { app } = buildTestApp();
  const res = await request(app).get('/api/auth/me').expect(200);

  assert.equal(res.body.authenticated, false);
  assert.equal(res.body.user, null);
});

test('API: /api/auth/login rejects invalid credentials and accepts valid ones', async () => {
  const { app } = buildTestApp();
  const agent = request.agent(app);

  await agent
    .post('/api/auth/login')
    .send({ username: 'admin', password: 'wrongpassword' })
    .expect(401);

  const loginRes = await agent
    .post('/api/auth/login')
    .send({ username: 'admin', password: 'correct-horse-battery-staple' })
    .expect(200);

  assert.equal(loginRes.body.ok, true);
  assert.equal(loginRes.body.user.username, 'admin');
  const csrf = loginRes.body.csrfToken;
  assert.match(csrf, /^[0-9a-f]{64}$/);

  const meRes = await agent.get('/api/auth/me').expect(200);
  assert.equal(meRes.body.authenticated, true);
  assert.equal(meRes.body.user.username, 'admin');

  const dashRes = await agent.get('/api/admin/dashboard').expect(200);
  assert.equal(dashRes.body.stats.total, 1);

  const createRes = await agent
    .post('/api/admin/announcements')
    .set('X-CSRF-Token', csrf)
    .field('title', 'New Research Grant')
    .field('category', 'News')
    .field('summary', 'Funding has been awarded for scientific labs.')
    .field('body', 'Detailed description of the new research funding grant.')
    .field('is_published', 'true')
    .expect(201);

  assert.equal(createRes.body.ok, true);
  assert.equal(createRes.body.id, 42);

  const updateRes = await agent
    .put('/api/admin/announcements/1')
    .set('X-CSRF-Token', csrf)
    .field('title', 'Updated Enrolment Notice')
    .field('category', 'Announcement')
    .field('summary', 'Applications deadline has been extended.')
    .field('body', 'Extended deadline information goes here.')
    .field('is_published', 'true')
    .expect(200);

  assert.equal(updateRes.body.ok, true);

  const deleteRes = await agent
    .delete('/api/admin/announcements/1')
    .set('X-CSRF-Token', csrf)
    .expect(200);
  assert.equal(deleteRes.body.ok, true);

  const logoutRes = await agent
    .post('/api/auth/logout')
    .set('X-CSRF-Token', csrf)
    .expect(200);
  assert.equal(logoutRes.body.ok, true);

  const postLogoutMe = await agent.get('/api/auth/me').expect(200);
  assert.equal(postLogoutMe.body.authenticated, false);
});

test('API: /healthz reports database availability', async () => {
  const { app } = buildTestApp();
  const res = await request(app).get('/healthz').expect(200);
  assert.equal(res.body.status, 'ok');
  assert.equal(res.body.database, 'up');
});

test('API: unknown API route returns 404', async () => {
  const { app } = buildTestApp();
  await request(app).get('/api/unknown-endpoint').expect(404);
});

test('SPA: serves Vite built index.html for root and client routes', async () => {
  const store = new session.MemoryStore();
  const db = createFakeDb();
  const app = createApp({ db, sessionStore: store });

  const homeRes = await request(app).get('/').expect(200);
  assert.match(homeRes.text, /<div id="root"><\/div>/);
  assert.match(homeRes.text, /Boumerdes/);

  const deptRes = await request(app).get('/departments').expect(200);
  assert.match(deptRes.text, /<div id="root"><\/div>/);

  const newsRes = await request(app).get('/news').expect(200);
  assert.match(newsRes.text, /<div id="root"><\/div>/);
});

test('Admin API: requires authentication for create, edit and delete', async () => {
  const { app } = buildTestApp();
  await announcementForm(request(app).post('/api/admin/announcements')).expect(401);
  await announcementForm(request(app).put('/api/admin/announcements/1')).expect(401);
  await request(app).delete('/api/admin/announcements/1').expect(401);
});

test('Admin API: rejects create, edit, delete and logout without a valid CSRF token', async () => {
  const { db, calls } = recordingDb();
  const app = createApp({ db, sessionStore: new session.MemoryStore() });
  const { agent } = await loginAgent(app);

  await announcementForm(agent.post('/api/admin/announcements')).expect(403);
  await announcementForm(
    agent.post('/api/admin/announcements').set('X-CSRF-Token', 'wrong')
  ).expect(403);
  await announcementForm(agent.put('/api/admin/announcements/1')).expect(403);
  await agent.delete('/api/admin/announcements/1').expect(403);
  await agent.post('/api/auth/logout').expect(403);

  const writes = calls.filter((c) => /^(INSERT|UPDATE|DELETE)/.test(c.sql));
  assert.equal(writes.length, 0, 'no write may reach the database');
});

test('Admin API: create sends the submitted values to PostgreSQL', async () => {
  const { db, calls } = recordingDb();
  const app = createApp({ db, sessionStore: new session.MemoryStore() });
  const { agent, csrf } = await loginAgent(app);

  const res = await announcementForm(
    agent.post('/api/admin/announcements').set('X-CSRF-Token', csrf)
  ).expect(201);
  assert.equal(res.body.id, 42);

  const insert = calls.find((c) => c.sql.startsWith('INSERT INTO announcements'));
  assert.ok(insert);
  assert.deepEqual(insert.params, [
    'Library opening hours',
    'The central library extends its opening hours.',
    'The central library is now open until 22:00 on weekdays.',
    'News',
    null,
    true,
  ]);
});

test('Admin API: create rejects invalid input with 422', async () => {
  const { db, calls } = recordingDb();
  const app = createApp({ db, sessionStore: new session.MemoryStore() });
  const { agent, csrf } = await loginAgent(app);

  const res = await agent
    .post('/api/admin/announcements')
    .set('X-CSRF-Token', csrf)
    .field('title', '')
    .field('category', 'NotACategory')
    .expect(422);
  assert.ok(res.body.errors.length > 0);
  assert.equal(calls.filter((c) => c.sql.startsWith('INSERT')).length, 0);
});

test('Admin API: edit updates the announcement with the given id', async () => {
  const { db, calls } = recordingDb();
  const app = createApp({ db, sessionStore: new session.MemoryStore() });
  const { agent, csrf } = await loginAgent(app);

  await announcementForm(
    agent.put('/api/admin/announcements/1').set('X-CSRF-Token', csrf)
  ).expect(200);

  const update = calls.find((c) => c.sql.startsWith('UPDATE announcements'));
  assert.ok(update);
  assert.equal(update.params[0], 'Library opening hours');
  assert.equal(update.params[6], 1);
});

test('Admin API: delete removes the announcement with the given id', async () => {
  const { db, calls } = recordingDb();
  const app = createApp({ db, sessionStore: new session.MemoryStore() });
  const { agent, csrf } = await loginAgent(app);

  await agent.delete('/api/admin/announcements/1').set('X-CSRF-Token', csrf).expect(200);
  const del = calls.find((c) => c.sql.startsWith('DELETE FROM announcements'));
  assert.ok(del);
  assert.deepEqual(del.params, [1]);

  await agent.delete('/api/admin/announcements/abc').set('X-CSRF-Token', csrf).expect(404);
});

test('Admin API: accepts PNG uploads and rejects SVG uploads', async () => {
  const { db, calls } = recordingDb();
  const app = createApp({ db, sessionStore: new session.MemoryStore() });
  const { agent, csrf } = await loginAgent(app);
  const before = new Set(fs.readdirSync(uploadsDir));

  try {
    const svg = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'
    );
    const svgRes = await announcementForm(
      agent.post('/api/admin/announcements').set('X-CSRF-Token', csrf)
    )
      .attach('image', svg, { filename: 'evil.svg', contentType: 'image/svg+xml' })
      .expect(422);
    assert.ok(svgRes.body.errors.some((e) => /PNG, JPG and WebP/.test(e)));

    await announcementForm(
      agent.post('/api/admin/announcements').set('X-CSRF-Token', csrf)
    )
      .attach('image', PNG_1X1, { filename: 'logo.png', contentType: 'image/png' })
      .expect(201);

    const insert = calls.find((c) => c.sql.startsWith('INSERT INTO announcements'));
    assert.match(insert.params[4], /^\/uploads\/announcement-[\w-]+\.png$/);
  } finally {
    for (const name of fs.readdirSync(uploadsDir)) {
      if (!before.has(name)) fs.unlinkSync(require('path').join(uploadsDir, name));
    }
  }
});

test('Auth API: blocks repeated failed logins with 429', async () => {
  const { app } = buildTestApp();
  for (let i = 0; i < 5; i += 1) {
    await request(app)
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'wrong' })
      .expect(401);
  }
  const blocked = await request(app)
    .post('/api/auth/login')
    .send({ username: 'admin', password: 'correct-horse-battery-staple' })
    .expect(429);
  assert.match(blocked.body.error, /Too many failed login attempts/);
});
