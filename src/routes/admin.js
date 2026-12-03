const express = require('express');
const { verifyCsrf } = require('../middleware/csrf');
const { validateAnnouncement } = require('../utils/validation');
const { uploadImage, deleteImage } = require('../utils/upload');

function requireLogin(req, res, next) {
  if (!req.session.user) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  next();
}

function getId(req) {
  const id = Number(req.params.id);
  if (Number.isInteger(id) && id > 0) return id;
  return null;
}

function adminRoutes(db) {
  const router = express.Router();

  router.use(requireLogin);

  router.get('/dashboard', async (req, res, next) => {
    try {
      const list = await db.query(
        `SELECT id, title, summary, category, image_url, is_published, published_at, updated_at
         FROM announcements
         ORDER BY updated_at DESC`
      );

      const total = list.rows.length;
      let published = 0;
      for (const row of list.rows) {
        if (row.is_published) published++;
      }

      res.json({
        stats: { total: total, published: published, drafts: total - published },
        announcements: list.rows,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/announcements/:id', async (req, res, next) => {
    try {
      const id = getId(req);
      if (!id) return res.status(404).json({ error: 'Announcement not found' });

      const result = await db.query('SELECT * FROM announcements WHERE id = $1', [id]);

      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'Announcement not found' });
      }
      res.json({ announcement: result.rows[0] });
    } catch (err) {
      next(err);
    }
  });

  router.post('/announcements', verifyCsrf, uploadImage, async (req, res, next) => {
    try {
      const errors = validateAnnouncement(req.body);
      if (req.uploadError) errors.push(req.uploadError);

      if (errors.length > 0) {
        if (req.file) deleteImage('/uploads/' + req.file.filename);
        return res.status(422).json({ errors: errors });
      }

      let imageUrl = null;
      if (req.file) imageUrl = '/uploads/' + req.file.filename;

      const result = await db.query(
        `INSERT INTO announcements (title, summary, body, category, image_url, is_published)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id`,
        [
          req.body.title.trim(),
          req.body.summary.trim(),
          req.body.body.trim(),
          req.body.category,
          imageUrl,
          req.body.is_published === 'true',
        ]
      );

      const id = result.rows[0].id;
      res.status(201).json({ ok: true, id: id, message: 'Announcement #' + id + ' created.' });
    } catch (err) {
      next(err);
    }
  });

  router.put('/announcements/:id', verifyCsrf, uploadImage, async (req, res, next) => {
    try {
      const id = getId(req);
      if (!id) return res.status(404).json({ error: 'Announcement not found' });

      const old = await db.query('SELECT image_url FROM announcements WHERE id = $1', [id]);
      if (old.rows.length === 0) {
        return res.status(404).json({ error: 'Announcement not found' });
      }

      const errors = validateAnnouncement(req.body);
      if (req.uploadError) errors.push(req.uploadError);

      if (errors.length > 0) {
        if (req.file) deleteImage('/uploads/' + req.file.filename);
        return res.status(422).json({ errors: errors });
      }

      const oldImage = old.rows[0].image_url;
      let imageUrl = oldImage;
      if (req.file) {
        imageUrl = '/uploads/' + req.file.filename;
      } else if (req.body.remove_image === '1') {
        imageUrl = null;
      }

      await db.query(
        `UPDATE announcements
         SET title = $1, summary = $2, body = $3, category = $4,
             image_url = $5, is_published = $6, updated_at = NOW()
         WHERE id = $7`,
        [
          req.body.title.trim(),
          req.body.summary.trim(),
          req.body.body.trim(),
          req.body.category,
          imageUrl,
          req.body.is_published === 'true',
          id,
        ]
      );

      if (oldImage && oldImage !== imageUrl) deleteImage(oldImage);

      res.json({ ok: true, id: id, message: 'Announcement #' + id + ' updated.' });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/announcements/:id', verifyCsrf, async (req, res, next) => {
    try {
      const id = getId(req);
      if (!id) return res.status(404).json({ error: 'Announcement not found' });

      const result = await db.query(
        'DELETE FROM announcements WHERE id = $1 RETURNING image_url',
        [id]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'Announcement not found' });
      }

      deleteImage(result.rows[0].image_url);
      res.json({ ok: true, message: 'Announcement #' + id + ' deleted.' });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

module.exports = adminRoutes;
