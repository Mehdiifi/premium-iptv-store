const express = require('express');
const crypto = require('crypto');
const { get, run } = require('../db');
const v = require('../validate');
const { hashPassword, verifyPassword, createSession, destroySession, requireAuth, rateLimit, resetRateLimit } = require('../auth');
const wrap = require('../wrap');

const router = express.Router();

function publicUser(user) {
  return { id: user.id, email: user.email, full_name: user.full_name, whatsapp: user.whatsapp, role: user.role };
}

router.post('/auth/register', wrap(async (req, res) => {
  if (!rateLimit(`register:${req.ip}`, 10, 60 * 60 * 1000)) {
    return res.status(429).json({ error: 'rate_limited', message: 'Trop de tentatives. Réessayez plus tard.' });
  }
  const fullName = v.str(req.body.full_name, { min: 2, max: 120 });
  const email = v.email(req.body.email);
  const password = v.password(req.body.password);
  const whatsapp = v.phone(req.body.whatsapp);
  if (!fullName) return res.status(400).json({ error: 'invalid_name', message: 'Nom complet invalide.' });
  if (!email) return res.status(400).json({ error: 'invalid_email', message: 'Adresse e-mail invalide.' });
  if (!password) return res.status(400).json({ error: 'invalid_password', message: 'Mot de passe : 8 caractères minimum, avec lettres et chiffres.' });
  if (!whatsapp) return res.status(400).json({ error: 'invalid_whatsapp', message: 'Numéro WhatsApp invalide.' });

  const existing = await get('SELECT id FROM users WHERE email = ?', [email]);
  if (existing) return res.status(409).json({ error: 'email_taken', message: 'Un compte existe déjà avec cet e-mail.' });

  const id = crypto.randomUUID();
  await run('INSERT INTO users (id, email, password_hash, full_name, whatsapp, role) VALUES (?,?,?,?,?,?)',
    [id, email, hashPassword(password), fullName, whatsapp, 'customer']);
  await run('UPDATE orders SET user_id = ? WHERE user_id IS NULL AND customer_email = ?', [id, email]);
  await run('UPDATE subscriptions SET user_id = ? WHERE user_id IS NULL AND lower(customer_email) = lower(?)', [id, email]);

  await createSession(res, id);
  res.status(201).json({ user: { id, email, full_name: fullName, whatsapp, role: 'customer' } });
}));

router.post('/auth/login', wrap(async (req, res) => {
  const email = v.email(req.body.email);
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  const key = `login:${req.ip}:${email || 'x'}`;
  if (!rateLimit(key, 8, 15 * 60 * 1000)) {
    return res.status(429).json({ error: 'rate_limited', message: 'Trop de tentatives. Réessayez dans 15 minutes.' });
  }
  if (!email || !password) return res.status(400).json({ error: 'invalid_credentials', message: 'E-mail ou mot de passe incorrect.' });
  const row = await get('SELECT * FROM users WHERE email = ?', [email]);
  if (!row || !verifyPassword(password, row.password_hash)) {
    return res.status(401).json({ error: 'invalid_credentials', message: 'E-mail ou mot de passe incorrect.' });
  }
  resetRateLimit(key);
  await createSession(res, row.id);
  res.json({ user: publicUser(row) });
}));

router.post('/auth/logout', wrap(async (req, res) => {
  await destroySession(req, res);
  res.json({ ok: true });
}));

router.get('/auth/me', (req, res) => {
  res.json({ user: req.user ? publicUser(req.user) : null });
});

router.patch('/me/profile', requireAuth, wrap(async (req, res) => {
  const fullName = req.body.full_name !== undefined ? v.str(req.body.full_name, { min: 2, max: 120 }) : req.user.full_name;
  const whatsapp = req.body.whatsapp !== undefined ? v.phone(req.body.whatsapp) : req.user.whatsapp;
  if (!fullName) return res.status(400).json({ error: 'invalid_name', message: 'Nom complet invalide.' });
  if (!whatsapp) return res.status(400).json({ error: 'invalid_whatsapp', message: 'Numéro WhatsApp invalide.' });
  await run('UPDATE users SET full_name = ?, whatsapp = ? WHERE id = ?', [fullName, whatsapp, req.user.id]);
  res.json({ user: { ...req.user, full_name: fullName, whatsapp } });
}));

module.exports = router;
