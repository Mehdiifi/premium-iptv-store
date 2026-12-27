const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

// Connexion : DATABASE_URL, sinon variables PG* standard.
// Sur Supabase (IPv4), utilisez le pooler "Session" : aws-0-<region>.pooler.supabase.com:5432
const ssl = process.env.PGSSL === 'disable' ? false
  : process.env.PGSSL === 'require' || process.env.NODE_ENV === 'production'
    ? { rejectUnauthorized: false } : undefined;

const pool = process.env.DATABASE_URL
  ? new Pool({ connectionString: process.env.DATABASE_URL, ssl, max: Number(process.env.PGPOOL_MAX || 5) })
  : new Pool({
      host: process.env.PGHOST || '127.0.0.1',
      port: Number(process.env.PGPORT || 5432),
      user: process.env.PGUSER || 'postgres',
      password: process.env.PGPASSWORD || 'postgres',
      database: process.env.PGDATABASE || 'iptv',
      ssl,
      max: Number(process.env.PGPOOL_MAX || 5),
    });

pool.on('error', (err) => console.error('[pg] pool error', err.message));

// Les requêtes sont écrites avec des `?` (portables) ; on les convertit en $1..$n.
function toPg(text) {
  let i = 0;
  return text.replace(/\?/g, () => `$${++i}`);
}

async function all(text, params = []) {
  const res = await pool.query(toPg(text), params);
  return res.rows;
}

async function get(text, params = []) {
  const res = await pool.query(toPg(text), params);
  return res.rows[0];
}

async function run(text, params = []) {
  return pool.query(toPg(text), params);
}

async function tx(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn({
      all: async (t, p = []) => (await client.query(toPg(t), p)).rows,
      get: async (t, p = []) => (await client.query(toPg(t), p)).rows[0],
      run: async (t, p = []) => client.query(toPg(t), p),
    });
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function migrate() {
  const sql = fs.readFileSync(path.join(__dirname, 'migrate.sql'), 'utf8');
  await pool.query(sql);
}

async function getSetting(key, fallback = null) {
  const row = await get('SELECT value FROM settings WHERE key = ?', [key]);
  if (!row) return fallback;
  return row.value;
}

async function setSetting(key, value) {
  await run('INSERT INTO settings (key, value) VALUES (?, ?::jsonb) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
    [key, JSON.stringify(value)]);
}

async function audit(actorId, action, entity, entityId, detail) {
  await run('INSERT INTO audit_log (actor_id, action, entity, entity_id, detail) VALUES (?,?,?,?,?::jsonb)',
    [actorId || null, action, entity, entityId || null, detail ? JSON.stringify(detail) : null]);
}

module.exports = { pool, all, get, run, tx, migrate, getSetting, setSetting, audit };
