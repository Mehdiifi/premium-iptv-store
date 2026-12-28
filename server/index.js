require('./env');
const path = require('path');
const express = require('express');
const { migrate, get } = require('./db');
const { attachUser } = require('./auth');
const { seedDemo, ensureAdminUser } = require('./seed');

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '200kb' }));

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Content-Security-Policy',
    "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; " +
    "font-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'");
  next();
});

app.use(attachUser);

app.use('/api', (req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const hasBody = Number(req.headers['content-length'] || 0) > 0;
  if (hasBody && !req.is('application/json')) {
    return res.status(415).json({ error: 'unsupported_media_type', message: 'Content-Type application/json requis.' });
  }
  if (req.get('X-Requested-With') !== 'XMLHttpRequest') {
    return res.status(403).json({ error: 'csrf_check_failed', message: 'Requête refusée.' });
  }
  next();
});

app.get('/api/health', async (req, res) => {
  try {
    await get('SELECT 1 AS ok');
    res.json({ ok: true, service: 'iptv-store', db: 'postgres', time: new Date().toISOString() });
  } catch (err) {
    res.status(503).json({ ok: false, error: 'db_unavailable' });
  }
});

app.use('/api', require('./routes/public'));
app.use('/api', require('./routes/auth'));
app.use('/api', require('./routes/orders'));
app.use('/api', require('./routes/me'));
app.use('/api', require('./routes/admin'));

app.use('/api', (req, res) => res.status(404).json({ error: 'not_found', message: 'Route inconnue.' }));

const dist = path.join(__dirname, '..', 'client', 'dist');
app.use(express.static(dist, { index: false, maxAge: '1h' }));
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) return next();
  res.sendFile(path.join(dist, 'index.html'), (err) => { if (err) next(err); });
});

app.use((err, req, res, next) => {
  console.error('[error]', err && err.message);
  if (res.headersSent) return next(err);
  res.status(500).json({ error: 'server_error', message: 'Une erreur est survenue. Réessayez.' });
});

async function start() {
  await migrate();
  const users = await get('SELECT COUNT(*) AS c FROM users');
  const settings = await get('SELECT COUNT(*) AS c FROM settings');
  if (Number(users.c) === 0 || Number(settings.c) === 0) {
    await seedDemo();
  }
  await ensureAdminUser();
  app.listen(PORT, () => console.log(`IPTV store prêt sur http://localhost:${PORT}`));
}

start().catch((err) => {
  console.error('Startup failed:', err.message);
  process.exit(1);
});
