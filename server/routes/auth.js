const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const pool = require('../db');

// token -> { userId, userName, isAdmin }
const tokens = new Map();

function generateToken() {
  return crypto.randomBytes(32).toString('hex');
}

// Middleware do sprawdzania tokenu - eksportowany osobno
function requireAuth(req, res, next) {
  const token = req.headers['x-auth-token'];
  if (!token || !tokens.has(token)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  req.user = tokens.get(token);
  next();
}

// POST /api/auth/login
router.post('/login', async (req, res) => {
  const { password } = req.body;
  if (!password) return res.status(400).json({ error: 'PIN is required' });
  try {
    const rows = await pool.query('SELECT * FROM users WHERE pin = ?', [password]);
    if (rows.length === 0) {
      return res.status(401).json({ error: 'Invalid PIN' });
    }
    const user = rows[0];
    const token = generateToken();
    tokens.set(token, { userId: user.id, userName: user.name, isAdmin: !!user.is_admin });
    res.json({ token, user: { id: user.id, name: user.name, isAdmin: !!user.is_admin } });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: err.message });
  }
});

// GET /api/auth/check
router.get('/check', (req, res) => {
  const token = req.headers['x-auth-token'];
  if (token && tokens.has(token)) {
    const user = tokens.get(token);
    res.json({ authenticated: true, user: { id: user.userId, name: user.userName, isAdmin: user.isAdmin } });
  } else {
    res.status(401).json({ authenticated: false });
  }
});

module.exports = router;
module.exports.requireAuth = requireAuth;
