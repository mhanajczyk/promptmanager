const express = require('express');
const router = express.Router();
const pool = require('../db');
const { requireAuth } = require('./auth');

router.use(requireAuth);

// GET /api/projects
router.get('/', async (req, res) => {
  try {
    // Admin sees all, regular users only assigned projects
    const isAdmin = req.user && req.user.isAdmin;
    const userId = req.user ? req.user.userId : null;
    let projects;
    if (isAdmin) {
      projects = await pool.query(
        `SELECT p.id, p.name, p.slug, p.description, p.url, p.color, p.logo_url, p.signature_url, p.created_at, p.updated_at,
                COALESCE(MAX(pr.updated_at), p.updated_at) as last_activity
         FROM projects p
         LEFT JOIN prompts pr ON pr.project_id = p.id
         GROUP BY p.id
         ORDER BY last_activity DESC`
      );
    } else {
      projects = await pool.query(
        `SELECT p.id, p.name, p.slug, p.description, p.url, p.color, p.logo_url, p.signature_url, p.created_at, p.updated_at,
                COALESCE(MAX(pr.updated_at), p.updated_at) as last_activity
         FROM projects p
         INNER JOIN user_projects up ON up.project_id = p.id AND up.user_id = ?
         LEFT JOIN prompts pr ON pr.project_id = p.id
         GROUP BY p.id
         ORDER BY last_activity DESC`,
        [userId]
      );
    }
    // Pobierz liczniki statusow per projekt
    const counts = await pool.query(
      `SELECT project_id, status, COUNT(*) as cnt
       FROM prompts GROUP BY project_id, status`
    );
    const countMap = {};
    for (const row of counts) {
      if (!countMap[row.project_id]) countMap[row.project_id] = {};
      countMap[row.project_id][row.status] = Number(row.cnt);
    }
    const result = projects.map(p => ({
      ...p,
      counts: countMap[p.id] || {}
    }));
    res.json(result);
  } catch (err) {
    console.error('GET /projects error:', err);
    res.status(500).json({ error: err.message });
  }
});

// POST /api/projects
router.post('/', async (req, res) => {
  try {
    const { name, description, url, color } = req.body;
    if (!name) return res.status(400).json({ error: 'name is required' });
    const slug = name.toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .substring(0, 100);
    await pool.query(
      'INSERT INTO projects (name, slug, description, url, color) VALUES (?, ?, ?, ?, ?)',
      [name, slug, description || '', url || null, color || '#3B82F6']
    );
    const rows = await pool.query('SELECT * FROM projects WHERE slug = ?', [slug]);
    res.status(201).json(rows[0]);
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Project with this name already exists' });
    }
    console.error('POST /projects error:', err);
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/projects/:id
router.put('/:id', async (req, res) => {
  try {
    const { name, description, url, color, logo_url } = req.body;
    const id = req.params.id;
    const fields = [];
    const values = [];
    if (name !== undefined) { fields.push('name = ?'); values.push(name); }
    if (description !== undefined) { fields.push('description = ?'); values.push(description); }
    if (url !== undefined) { fields.push('url = ?'); values.push(url); }
    if (color !== undefined) { fields.push('color = ?'); values.push(color); }
    if (logo_url !== undefined) { fields.push('logo_url = ?'); values.push(logo_url); }
    if (fields.length === 0) return res.status(400).json({ error: 'No fields to update' });
    values.push(id);
    await pool.query(`UPDATE projects SET ${fields.join(', ')} WHERE id = ?`, values);
    const rows = await pool.query('SELECT * FROM projects WHERE id = ?', [id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Project not found' });
    res.json(rows[0]);
  } catch (err) {
    console.error('PUT /projects/:id error:', err);
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/projects/:id
router.delete('/:id', async (req, res) => {
  try {
    const result = await pool.query('DELETE FROM projects WHERE id = ?', [req.params.id]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Project not found' });
    res.json({ ok: true });
  } catch (err) {
    console.error('DELETE /projects/:id error:', err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
