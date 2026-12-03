const express = require('express');
const config = require('../config');

function publicRoutes(db) {
  const router = express.Router();

  router.get('/home', async (req, res, next) => {
    try {
      const latest = await db.query(
        `SELECT id, title, summary, category, image_url, published_at
         FROM announcements
         WHERE is_published = TRUE
         ORDER BY published_at DESC
         LIMIT 3`
      );
      const departments = await db.query('SELECT COUNT(*)::int AS count FROM departments');
      const announcements = await db.query(
        'SELECT COUNT(*)::int AS count FROM announcements WHERE is_published = TRUE'
      );

      res.json({
        recentAnnouncements: latest.rows,
        stats: {
          departments: departments.rows[0].count,
          announcements: announcements.rows[0].count,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/departments', async (req, res, next) => {
    try {
      const result = await db.query('SELECT * FROM departments ORDER BY name');
      res.json({ departments: result.rows });
    } catch (err) {
      next(err);
    }
  });

  router.get('/news', async (req, res, next) => {
    try {
      const category = req.query.category || '';
      const search = req.query.q || '';

      let sql = `SELECT id, title, summary, category, image_url, published_at
                 FROM announcements
                 WHERE is_published = TRUE`;
      const values = [];

      if (config.categories.includes(category)) {
        values.push(category);
        sql += ` AND category = $${values.length}`;
      }

      if (typeof search === 'string' && search.trim() !== '') {
        values.push('%' + search.trim() + '%');
        sql += ` AND (title ILIKE $${values.length} OR summary ILIKE $${values.length})`;
      }

      sql += ' ORDER BY published_at DESC';

      const result = await db.query(sql, values);
      res.json({
        announcements: result.rows,
        categories: config.categories,
        selectedCategory: category,
        searchQuery: search,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/news/:id', async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id < 1) {
        return res.status(404).json({ error: 'Announcement not found.' });
      }

      const result = await db.query(
        'SELECT * FROM announcements WHERE id = $1 AND is_published = TRUE',
        [id]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'Announcement not found.' });
      }

      res.json({ announcement: result.rows[0] });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

module.exports = publicRoutes;
