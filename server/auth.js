const crypto = require('crypto');
const { get, run } = require('./db');

const SESSION_COOKIE = 'sid';
const SESSION_DAYS = 30;

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

function verifyPassword(password, stored) {
  try {
    const [scheme, salt, hash] = String(stored).split('$');
    if (scheme !== 'scrypt' || !salt || !hash) return false;
    const candidate = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(hash, 'hex');
    return candidate.length === expected.length && crypto.timingSafeEqual(candidate, expected);
  } catch {
    return false;
  }
}

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function parseCookies(req) {
  const out = {};
  for (const part of (req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i === -1) continue;
    out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

async function createSession(res, userId) {
  const token = crypto.randomBytes(32).toString('base64url');
  const expires = new Date(Date.now() + SESSION_DAYS * 24 * 3600 * 1000);
  await run('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?,?,?)', [sha256(token), userId, expires]);
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader('Set-Cookie',
    `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 24 * 3600}${secure}`);
}

async function destroySession(req, res) {
  const token = parseCookies(req)[SESSION_COOKIE];
  if (token) await run('DELETE FROM sessions WHERE token_hash = ?', [sha256(token)]);
  res.setHeader('Set-Cookie', `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
}

async function attachUser(req, res, next) {
  req.user = null;
  try {
    const token = parseCookies(req)[SESSION_COOKIE];
    if (token) {
      const row = await get(
        `SELECT u.id, u.email, u.full_name, u.whatsapp, u.role, s.expires_at
         FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?`, [sha256(token)]);
      if (row && new Date(row.expires_at) > new Date()) {
        req.user = { id: row.id, email: row.email, full_name: row.full_name, whatsapp: row.whatsapp, role: row.role };
      } else if (row) {
        await run('DELETE FROM sessions WHERE token_hash = ?', [sha256(token)]);
      }
    }
  } catch (err) {
    console.error('[auth]', err.message);
  }
  next();
}

function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'auth_required', message: 'Connexion requise.' });
  next();
}

function requireAdmin(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'auth_required', message: 'Connexion requise.' });
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'forbidden', message: 'Accès réservé à l’administrateur.' });
  next();
}

const attempts = new Map();
function rateLimit(key, max = 8, windowMs = 15 * 60 * 1000) {
  const now = Date.now();
  const entry = attempts.get(key) || { count: 0, reset: now + windowMs };
  if (now > entry.reset) { entry.count = 0; entry.reset = now + windowMs; }
  entry.count += 1;
  attempts.set(key, entry);
  return entry.count <= max;
}
function resetRateLimit(key) { attempts.delete(key); }

module.exports = {
  hashPassword, verifyPassword, createSession, destroySession, attachUser,
  requireAuth, requireAdmin, rateLimit, resetRateLimit, parseCookies,
};
