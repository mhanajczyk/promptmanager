const express = require('express');
const router = express.Router({ mergeParams: true });
const pool = require('../db');
const { requireAuth } = require('./auth');

router.use(requireAuth);

const STATUS_LABELS = {
  new: 'Nowy',
  in_progress: 'W trakcie',
  resolved: 'Gotowy',
  rejected: 'Odrzucony'
};

// Parse links/attachments JSON from DB rows
function parsePromptJson(row) {
  if (row.links && typeof row.links === 'string') {
    try { row.links = JSON.parse(row.links); } catch { row.links = []; }
  }
  if (row.attachments && typeof row.attachments === 'string') {
    try { row.attachments = JSON.parse(row.attachments); } catch { row.attachments = []; }
  }
  if (row.subtasks && typeof row.subtasks === 'string') {
    try { row.subtasks = JSON.parse(row.subtasks); } catch { row.subtasks = []; }
  }
  return row;
}

async function logAction(promptId, projectId, action, fieldName, oldValue, newValue, userId) {
  try {
    await pool.query(
      'INSERT INTO prompt_logs (prompt_id, project_id, action, field_name, old_value, new_value, user_id) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [promptId, projectId, action, fieldName, oldValue ? String(oldValue).substring(0, 500) : null, newValue ? String(newValue).substring(0, 500) : null, userId || null]
    );
  } catch (err) {
    console.error('Log error:', err);
  }
}

// GET /api/projects/:projectId/prompts
router.get('/', async (req, res) => {
  try {
    const rows = await pool.query(
      `SELECT p.*, u1.name as created_by_name, u2.name as updated_by_name
       FROM prompts p
       LEFT JOIN users u1 ON p.created_by = u1.id
       LEFT JOIN users u2 ON p.updated_by = u2.id
       WHERE p.project_id = ? ORDER BY p.sort_order, p.created_at`,
      [req.params.projectId]
    );
    res.json(rows.map(parsePromptJson));
  } catch (err) {
    console.error('GET prompts error:', err);
    res.status(500).json({ error: err.message });
  }
});

// GET /api/projects/:projectId/prompts/:id/logs
router.get('/:id/logs', async (req, res) => {
  try {
    const rows = await pool.query(
      `SELECT pl.*, u.name as user_name
       FROM prompt_logs pl
       LEFT JOIN users u ON pl.user_id = u.id
       WHERE pl.prompt_id = ? AND pl.project_id = ?
       ORDER BY pl.created_at DESC LIMIT 100`,
      [req.params.id, req.params.projectId]
    );
    res.json(rows);
  } catch (err) {
    console.error('GET logs error:', err);
    res.status(500).json({ error: err.message });
  }
});

// POST /api/projects/:projectId/prompts
router.post('/', async (req, res) => {
  try {
    const { title, content, category_id, link, links } = req.body;
    if (!title) return res.status(400).json({ error: 'title is required' });
    const projectId = req.params.projectId;
    const maxRow = await pool.query(
      'SELECT COALESCE(MAX(sort_order), 0) + 1 as next_order FROM prompts WHERE project_id = ?',
      [projectId]
    );
    const sortOrder = Number(maxRow[0].next_order);
    const userId = req.user ? req.user.userId : null;
    const result = await pool.query(
      'INSERT INTO prompts (project_id, category_id, title, content, sort_order, link, links, created_by, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [projectId, category_id || null, title, content || '', sortOrder, link || null, links ? JSON.stringify(links) : null, userId, userId]
    );
    await logAction(result.insertId, projectId, 'created', null, null, title, userId);
    const rows = await pool.query(
      `SELECT p.*, u1.name as created_by_name, u2.name as updated_by_name
       FROM prompts p LEFT JOIN users u1 ON p.created_by = u1.id LEFT JOIN users u2 ON p.updated_by = u2.id
       WHERE p.id = ?`, [result.insertId]);
    res.status(201).json(parsePromptJson(rows[0]));
  } catch (err) {
    console.error('POST prompts error:', err);
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/projects/:projectId/prompts/reorder
router.put('/reorder', async (req, res) => {
  try {
    const { order } = req.body;
    if (!Array.isArray(order)) return res.status(400).json({ error: 'order array is required' });
    for (let i = 0; i < order.length; i++) {
      await pool.query('UPDATE prompts SET sort_order = ? WHERE id = ? AND project_id = ?',
        [i, order[i], req.params.projectId]);
    }
    res.json({ ok: true });
  } catch (err) {
    console.error('PUT prompts/reorder error:', err);
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/projects/:projectId/prompts/:id
router.put('/:id', async (req, res) => {
  try {
    const { title, content, status, solution, category_id, link, links, attachments, subtasks } = req.body;
    const id = req.params.id;
    const projectId = req.params.projectId;

    // Fetch old state for diff logging
    const oldRows = await pool.query('SELECT * FROM prompts WHERE id = ? AND project_id = ?', [id, projectId]);
    if (oldRows.length === 0) return res.status(404).json({ error: 'Prompt not found' });
    const old = parsePromptJson({ ...oldRows[0] });

    const userId = req.user ? req.user.userId : null;
    const fields = [];
    const values = [];
    if (title !== undefined) { fields.push('title = ?'); values.push(title); }
    if (content !== undefined) { fields.push('content = ?'); values.push(content); }
    if (status !== undefined) { fields.push('status = ?'); values.push(status); }
    if (solution !== undefined) { fields.push('solution = ?'); values.push(solution); }
    if (category_id !== undefined) { fields.push('category_id = ?'); values.push(category_id); }
    if (link !== undefined) { fields.push('link = ?'); values.push(link); }
    if (links !== undefined) { fields.push('links = ?'); values.push(JSON.stringify(links)); }
    if (attachments !== undefined) { fields.push('attachments = ?'); values.push(JSON.stringify(attachments)); }
    if (subtasks !== undefined) { fields.push('subtasks = ?'); values.push(JSON.stringify(subtasks)); }
    if (fields.length === 0) return res.status(400).json({ error: 'No fields to update' });
    fields.push('updated_by = ?'); values.push(userId);
    values.push(id);
    values.push(projectId);
    await pool.query(`UPDATE prompts SET ${fields.join(', ')} WHERE id = ? AND project_id = ?`, values);

    // Log significant changes
    if (status !== undefined && status !== old.status) {
      await logAction(id, projectId, 'status_change', 'status', STATUS_LABELS[old.status] || old.status, STATUS_LABELS[status] || status, userId);
    }
    if (title !== undefined && title !== old.title) {
      await logAction(id, projectId, 'edit', 'title', old.title, title, userId);
    }
    if (content !== undefined && content !== (old.content || '')) {
      await logAction(id, projectId, 'edit', 'content', null, null, userId);
    }
    if (solution !== undefined && solution !== (old.solution || '')) {
      await logAction(id, projectId, 'edit', 'solution', null, solution ? 'Dodano rozwiazanie' : 'Usunieto rozwiazanie', userId);
    }
    if (category_id !== undefined && category_id !== old.category_id) {
      await logAction(id, projectId, 'edit', 'category', String(old.category_id || ''), String(category_id || ''), userId);
    }

    const rows = await pool.query(
      `SELECT p.*, u1.name as created_by_name, u2.name as updated_by_name
       FROM prompts p LEFT JOIN users u1 ON p.created_by = u1.id LEFT JOIN users u2 ON p.updated_by = u2.id
       WHERE p.id = ?`, [id]);
    res.json(parsePromptJson(rows[0]));
  } catch (err) {
    console.error('PUT prompts/:id error:', err);
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/projects/:projectId/prompts/:id
router.delete('/:id', async (req, res) => {
  try {
    const result = await pool.query(
      'DELETE FROM prompts WHERE id = ? AND project_id = ?',
      [req.params.id, req.params.projectId]
    );
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Prompt not found' });
    res.json({ ok: true });
  } catch (err) {
    console.error('DELETE prompts/:id error:', err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
