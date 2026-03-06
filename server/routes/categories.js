const express = require('express');
const router = express.Router({ mergeParams: true });
const pool = require('../db');
const { requireAuth } = require('./auth');

router.use(requireAuth);

// GET /api/projects/:projectId/categories
router.get('/', async (req, res) => {
  try {
    const rows = await pool.query(
      'SELECT * FROM categories WHERE project_id = ? ORDER BY sort_order, name',
      [req.params.projectId]
    );
    res.json(rows);
  } catch (err) {
    console.error('GET categories error:', err);
    res.status(500).json({ error: err.message });
  }
});

// POST /api/projects/:projectId/categories
router.post('/', async (req, res) => {
  try {
    const { name } = req.body;
    if (!name) return res.status(400).json({ error: 'name is required' });
    const projectId = req.params.projectId;
    const maxRow = await pool.query(
      'SELECT COALESCE(MAX(sort_order), 0) + 1 as next_order FROM categories WHERE project_id = ?',
      [projectId]
    );
    const sortOrder = Number(maxRow[0].next_order);
    const result = await pool.query(
      'INSERT INTO categories (project_id, name, sort_order) VALUES (?, ?, ?)',
      [projectId, name, sortOrder]
    );
    const rows = await pool.query('SELECT * FROM categories WHERE id = ?', [result.insertId]);
    res.status(201).json(rows[0]);
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Kategoria o tej nazwie juz istnieje' });
    }
    console.error('POST categories error:', err);
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/projects/:projectId/categories/:id
router.put('/:id', async (req, res) => {
  try {
    const { name } = req.body;
    if (!name) return res.status(400).json({ error: 'name is required' });
    await pool.query(
      'UPDATE categories SET name = ? WHERE id = ? AND project_id = ?',
      [name, req.params.id, req.params.projectId]
    );
    const rows = await pool.query('SELECT * FROM categories WHERE id = ?', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Category not found' });
    res.json(rows[0]);
  } catch (err) {
    console.error('PUT categories error:', err);
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/projects/:projectId/categories/:id
router.delete('/:id', async (req, res) => {
  try {
    const result = await pool.query(
      'DELETE FROM categories WHERE id = ? AND project_id = ?',
      [req.params.id, req.params.projectId]
    );
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Category not found' });
    res.json({ ok: true });
  } catch (err) {
    console.error('DELETE categories error:', err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
