const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const authRouter = require('./routes/auth');
const projectsRouter = require('./routes/projects');
const promptsRouter = require('./routes/prompts');
const categoriesRouter = require('./routes/categories');
const usersRouter = require('./routes/users');
const pool = require('./db');
const { requireAuth } = require('./routes/auth');

const app = express();
const PORT = 3006;

app.use(cors());
app.use(express.json({ limit: '1mb' }));

// Static assets for logos
app.use('/uploads', express.static('/var/www/assets/prompt-manager'));

// Logo upload
const logoStorage = multer.diskStorage({
  destination: '/var/www/assets/prompt-manager/logos',
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `project-${req.params.projectId}-${Date.now()}${ext}`);
  }
});
const logoUpload = multer({
  storage: logoStorage,
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['.jpg', '.jpeg', '.png', '.svg', '.webp'];
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, allowed.includes(ext));
  }
});

app.use('/api/auth', authRouter);
app.use('/api/projects', projectsRouter);
app.use('/api/users', usersRouter);
app.use('/api/projects/:projectId/categories', categoriesRouter);
app.use('/api/projects/:projectId/prompts', promptsRouter);

// Logo upload endpoint
app.post('/api/projects/:projectId/logo', requireAuth, logoUpload.single('logo'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Brak pliku' });
    const logoUrl = `/uploads/logos/${req.file.filename}`;
    await pool.query('UPDATE projects SET logo_url = ? WHERE id = ?', [logoUrl, req.params.projectId]);
    res.json({ logo_url: logoUrl });
  } catch (err) {
    console.error('Logo upload error:', err);
    res.status(500).json({ error: err.message });
  }
});

// Signature upload endpoint
app.post('/api/projects/:projectId/signature', requireAuth, logoUpload.single('logo'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Brak pliku' });
    const sigUrl = `/uploads/logos/${req.file.filename}`;
    await pool.query('UPDATE projects SET signature_url = ? WHERE id = ?', [sigUrl, req.params.projectId]);
    res.json({ signature_url: sigUrl });
  } catch (err) {
    console.error('Signature upload error:', err);
    res.status(500).json({ error: err.message });
  }
});

// Attachment upload
const attachStorage = multer.diskStorage({
  destination: '/var/www/assets/prompt-manager/attachments',
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safe = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_').substring(0, 60);
    cb(null, `${req.params.promptId}-${Date.now()}-${safe}`);
  }
});
const attachUpload = multer({
  storage: attachStorage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['.pdf', '.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.doc', '.docx', '.xls', '.xlsx', '.txt', '.csv'];
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, allowed.includes(ext));
  }
});

app.post('/api/projects/:projectId/prompts/:promptId/attachments', requireAuth, attachUpload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Brak pliku' });
    const fileUrl = `/uploads/attachments/${req.file.filename}`;
    const attachment = {
      name: req.body.name || req.file.originalname,
      url: fileUrl,
      size: req.file.size,
      type: req.file.mimetype
    };
    // Get current attachments
    const rows = await pool.query('SELECT attachments FROM prompts WHERE id = ? AND project_id = ?', [req.params.promptId, req.params.projectId]);
    if (rows.length === 0) return res.status(404).json({ error: 'Prompt not found' });
    let attachments = [];
    try { attachments = JSON.parse(rows[0].attachments) || []; } catch {}
    attachments.push(attachment);
    await pool.query('UPDATE prompts SET attachments = ? WHERE id = ?', [JSON.stringify(attachments), req.params.promptId]);
    res.json(attachment);
  } catch (err) {
    console.error('Attachment upload error:', err);
    res.status(500).json({ error: err.message });
  }
});

// Global search
app.get('/api/search', requireAuth, async (req, res) => {
  try {
    const q = req.query.q;
    if (!q || q.length < 2) return res.json([]);
    const term = `%${q}%`;
    const isAdmin = req.user && req.user.isAdmin;
    const userId = req.user ? req.user.userId : null;
    const projectFilter = isAdmin ? '' : 'AND EXISTS (SELECT 1 FROM user_projects up WHERE up.project_id = p.project_id AND up.user_id = ?)';
    const params = isAdmin ? [term, term, term] : [term, term, term, userId];
    const rows = await pool.query(
      `SELECT p.*, pr.name as project_name, pr.color as project_color, pr.logo_url as project_logo,
              u1.name as created_by_name, u2.name as updated_by_name
       FROM prompts p
       JOIN projects pr ON p.project_id = pr.id
       LEFT JOIN users u1 ON p.created_by = u1.id
       LEFT JOIN users u2 ON p.updated_by = u2.id
       WHERE (p.title LIKE ? OR p.content LIKE ? OR p.solution LIKE ?) ${projectFilter}
       ORDER BY p.updated_at DESC
       LIMIT 30`,
      params
    );
    res.json(rows);
  } catch (err) {
    console.error('Search error:', err);
    res.status(500).json({ error: err.message });
  }
});

// Recent prompts across all projects
app.get('/api/recent', requireAuth, async (req, res) => {
  try {
    const isAdmin = req.user && req.user.isAdmin;
    const userId = req.user ? req.user.userId : null;
    const projectFilter = isAdmin ? '' : 'WHERE EXISTS (SELECT 1 FROM user_projects up WHERE up.project_id = p.project_id AND up.user_id = ?)';
    const params = isAdmin ? [] : [userId];
    const rows = await pool.query(
      `SELECT p.*, pr.name as project_name, pr.color as project_color, pr.id as proj_id,
              u1.name as created_by_name, u2.name as updated_by_name
       FROM prompts p
       JOIN projects pr ON p.project_id = pr.id
       LEFT JOIN users u1 ON p.created_by = u1.id
       LEFT JOIN users u2 ON p.updated_by = u2.id
       ${projectFilter}
       ORDER BY p.updated_at DESC
       LIMIT 10`,
      params
    );
    res.json(rows);
  } catch (err) {
    console.error('Recent error:', err);
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`Prompt Manager API running on port ${PORT}`);
});
