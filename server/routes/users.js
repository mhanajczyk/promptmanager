const express = require('express');
const router = express.Router();
const pool = require('../db');
const { requireAuth } = require('./auth');

router.use(requireAuth);

// GET /api/users
router.get('/', async (req, res) => {
  try {
    const rows = await pool.query('SELECT id, name, pin, is_admin, created_at FROM users ORDER BY created_at');
    // Attach assigned project IDs per user
    const assignments = await pool.query('SELECT user_id, project_id FROM user_projects');
    const assignMap = {};
    for (const a of assignments) {
      if (!assignMap[a.user_id]) assignMap[a.user_id] = [];
      assignMap[a.user_id].push(a.project_id);
    }
    const result = rows.map(u => ({ ...u, project_ids: assignMap[u.id] || [] }));
    res.json(result);
  } catch (err) {
    console.error('GET /users error:', err);
    res.status(500).json({ error: err.message });
  }
});

// POST /api/users
router.post('/', async (req, res) => {
  try {
    if (!req.user.isAdmin) return res.status(403).json({ error: 'Only admin can manage users' });
    const { name, pin } = req.body;
    if (!name || !pin) return res.status(400).json({ error: 'name and pin are required' });
    if (!/^\d{4}$/.test(pin)) return res.status(400).json({ error: 'PIN must be exactly 4 digits' });
    await pool.query('INSERT INTO users (name, pin) VALUES (?, ?)', [name, pin]);
    const rows = await pool.query('SELECT id, name, pin, is_admin, created_at FROM users WHERE pin = ?', [pin]);
    res.status(201).json(rows[0]);
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Ten PIN jest juz zajety' });
    }
    console.error('POST /users error:', err);
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/users/:id
router.put('/:id', async (req, res) => {
  try {
    if (!req.user.isAdmin) return res.status(403).json({ error: 'Only admin can manage users' });
    const { name, pin } = req.body;
    const id = req.params.id;
    const fields = [];
    const values = [];
    if (name !== undefined) { fields.push('name = ?'); values.push(name); }
    if (pin !== undefined) {
      if (!/^\d{4}$/.test(pin)) return res.status(400).json({ error: 'PIN must be exactly 4 digits' });
      fields.push('pin = ?'); values.push(pin);
    }
    if (fields.length === 0) return res.status(400).json({ error: 'No fields to update' });
    values.push(id);
    await pool.query(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`, values);
    const rows = await pool.query('SELECT id, name, pin, is_admin, created_at FROM users WHERE id = ?', [id]);
    if (rows.length === 0) return res.status(404).json({ error: 'User not found' });
    res.json(rows[0]);
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Ten PIN jest juz zajety' });
    }
    console.error('PUT /users/:id error:', err);
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/users/:id
router.delete('/:id', async (req, res) => {
  try {
    if (!req.user.isAdmin) return res.status(403).json({ error: 'Only admin can manage users' });
    const id = req.params.id;
    // Don't allow deleting yourself
    if (Number(id) === req.user.userId) return res.status(400).json({ error: 'Nie mozesz usunac siebie' });
    const result = await pool.query('DELETE FROM users WHERE id = ?', [id]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'User not found' });
    res.json({ ok: true });
  } catch (err) {
    console.error('DELETE /users/:id error:', err);
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/users/:id/projects — set assigned projects
router.put('/:id/projects', async (req, res) => {
  try {
    if (!req.user.isAdmin) return res.status(403).json({ error: 'Only admin can manage users' });
    const userId = req.params.id;
    const { project_ids } = req.body;
    if (!Array.isArray(project_ids)) return res.status(400).json({ error: 'project_ids must be an array' });
    // Replace all assignments
    await pool.query('DELETE FROM user_projects WHERE user_id = ?', [userId]);
    for (const pid of project_ids) {
      await pool.query('INSERT INTO user_projects (user_id, project_id) VALUES (?, ?)', [userId, pid]);
    }
    res.json({ ok: true, project_ids });
  } catch (err) {
    console.error('PUT /users/:id/projects error:', err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
