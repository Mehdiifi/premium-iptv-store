const express = require('express');
const crypto = require('crypto');
const { all, get, run, getSetting, setSetting, audit } = require('../db');
const { requireAdmin } = require('../auth');
const v = require('../validate');
const { setOrderStatus, orderById, publicOrder, publicPlan, formatMAD, sweepExpirations, TRANSITIONS } = require('../lib');
const wrap = require('../wrap');

const router = express.Router();
router.use('/admin', requireAdmin);

router.get('/admin/stats', wrap(async (req, res) => {
  await sweepExpirations();
  const salesRow = await get("SELECT COALESCE(SUM(total_centimes),0) AS s FROM orders WHERE status IN ('paid','activated','expired')");
  const monthRow = await get(`SELECT COALESCE(SUM(total_centimes),0) AS s FROM orders
    WHERE status IN ('paid','activated','expired') AND to_char(COALESCE(paid_at, created_at), 'YYYY-MM') = to_char(now(), 'YYYY-MM')`);
  const counts = {
    customers: Number((await get("SELECT COUNT(*) AS c FROM users WHERE role = 'customer'")).c),
    orders: Number((await get('SELECT COUNT(*) AS c FROM orders')).c),
    pending: Number((await get("SELECT COUNT(*) AS c FROM orders WHERE status = 'pending'")).c),
    active_subscriptions: Number((await get("SELECT COUNT(*) AS c FROM subscriptions WHERE status = 'active'")).c),
    expired_subscriptions: Number((await get("SELECT COUNT(*) AS c FROM subscriptions WHERE status = 'expired'")).c),
    active_plans: Number((await get('SELECT COUNT(*) AS c FROM plans WHERE is_active = true')).c),
  };
  const revenueRows = await all(`SELECT to_char(COALESCE(paid_at, created_at), 'YYYY-MM') AS month, SUM(total_centimes) AS total
    FROM orders WHERE status IN ('paid','activated','expired') GROUP BY 1 ORDER BY 1 DESC LIMIT 6`);
  const recentRows = await all('SELECT id FROM orders ORDER BY created_at DESC LIMIT 8');
  const recent = [];
  for (const r of recentRows) {
    const full = await orderById(r.id);
    recent.push({ ...publicOrder(full), total: formatMAD(full.total_centimes) });
  }
  res.json({
    totals: {
      total_sales_centimes: Number(salesRow.s), total_sales: formatMAD(salesRow.s),
      month_revenue_centimes: Number(monthRow.s), month_revenue: formatMAD(monthRow.s),
      ...counts,
    },
    revenue_by_month: revenueRows.reverse().map((r) => ({ month: r.month, total_centimes: Number(r.total), total: formatMAD(r.total) })),
    recent_orders: recent,
    transitions: TRANSITIONS,
  });
}));

router.get('/admin/orders', wrap(async (req, res) => {
  await sweepExpirations();
  const status = req.query.status && req.query.status !== 'all' ? String(req.query.status) : null;
  const q = req.query.q ? `%${String(req.query.q).toLowerCase()}%` : null;
  let sql = 'SELECT id FROM orders WHERE 1=1';
  const params = [];
  if (status) { sql += ' AND status = ?'; params.push(status); }
  if (q) { sql += ' AND (lower(id) LIKE ? OR lower(customer_email) LIKE ? OR lower(customer_name) LIKE ?)'; params.push(q, q, q); }
  sql += ' ORDER BY created_at DESC LIMIT 200';
  const rows = await all(sql, params);
  const orders = [];
  for (const r of rows) {
    const full = await orderById(r.id);
    orders.push({
      ...publicOrder(full),
      total: formatMAD(full.total_centimes),
      subtotal: formatMAD(full.subtotal_centimes),
      discount: formatMAD(full.discount_centimes),
      admin_note: full.admin_note,
    });
  }
  res.json({ orders, transitions: TRANSITIONS });
}));

router.patch('/admin/orders/:id', wrap(async (req, res) => {
  const status = v.oneOf(req.body.status, ['paid', 'activated', 'expired', 'cancelled']);
  if (!status) return res.status(400).json({ error: 'invalid_status', message: 'Statut invalide.' });
  const reference = req.body.payment_reference !== undefined ? v.str(req.body.payment_reference, { min: 3, max: 120 }) : null;
  const note = req.body.admin_note !== undefined ? v.str(req.body.admin_note, { min: 0, max: 500 }) : null;
  if (status === 'paid' && !reference) {
    return res.status(400).json({ error: 'payment_reference_required', message: 'Indiquez la référence du virement pour confirmer le paiement.' });
  }
  try {
    const updated = await setOrderStatus(req.params.id, status, { adminId: req.user.id, paymentReference: reference, adminNote: note });
    res.json({ order: publicOrder(updated) });
  } catch (err) {
    const messages = {
      order_not_found: 'Commande introuvable.',
      invalid_transition: 'Ce changement de statut n’est pas autorisé.',
      payment_reference_required: 'Référence de paiement requise.',
    };
    const code = err.code || 'update_failed';
    res.status(code === 'order_not_found' ? 404 : 400).json({ error: code, message: messages[code] || 'Mise à jour impossible.' });
  }
}));

router.get('/admin/customers', wrap(async (req, res) => {
  const rows = await all(`SELECT u.*,
      (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id) AS orders_count,
      (SELECT COALESCE(SUM(o.total_centimes),0) FROM orders o WHERE o.user_id = u.id AND o.status IN ('paid','activated','expired')) AS spent,
      (SELECT COUNT(*) FROM subscriptions s WHERE s.user_id = u.id AND s.status = 'active') AS active_subs
    FROM users u WHERE u.role = 'customer' ORDER BY u.created_at DESC`);
  res.json({
    customers: rows.map((u) => ({
      id: u.id, email: u.email, full_name: u.full_name, whatsapp: u.whatsapp, created_at: u.created_at,
      orders_count: Number(u.orders_count), active_subs: Number(u.active_subs),
      spent_centimes: Number(u.spent), spent: formatMAD(Number(u.spent)),
    })),
  });
}));

router.patch('/admin/customers/:id', wrap(async (req, res) => {
  const user = await get("SELECT * FROM users WHERE id = ? AND role = 'customer'", [req.params.id]);
  if (!user) return res.status(404).json({ error: 'not_found', message: 'Client introuvable.' });
  const fullName = req.body.full_name !== undefined ? v.str(req.body.full_name, { min: 2, max: 120 }) : user.full_name;
  const whatsapp = req.body.whatsapp !== undefined ? v.phone(req.body.whatsapp) : user.whatsapp;
  if (!fullName) return res.status(400).json({ error: 'invalid_name', message: 'Nom invalide.' });
  if (!whatsapp) return res.status(400).json({ error: 'invalid_whatsapp', message: 'Numéro invalide.' });
  await run('UPDATE users SET full_name = ?, whatsapp = ? WHERE id = ?', [fullName, whatsapp, user.id]);
  await audit(req.user.id, 'customer_updated', 'user', user.id, { fullName, whatsapp });
  res.json({ ok: true });
}));

router.get('/admin/plans', wrap(async (req, res) => {
  const rows = await all('SELECT * FROM plans ORDER BY sort_order ASC');
  res.json({ plans: rows.map(publicPlan) });
}));

function planPayload(body, existing) {
  const names = {
    fr: v.str(body.name_fr, { min: 2, max: 60 }),
    ar: v.str(body.name_ar, { min: 2, max: 60 }),
    en: v.str(body.name_en, { min: 2, max: 60 }),
  };
  const months = v.int(body.months, { min: 1, max: 36 });
  const price = v.int(body.price_centimes, { min: 0, max: 100000000 });
  const devices = v.int(body.devices, { min: 1, max: 10 });
  if (!names.fr || !names.ar || !names.en) return { error: 'invalid_name', message: 'Les trois noms (FR, AR, EN) sont requis.' };
  if (months === null) return { error: 'invalid_months', message: 'Durée invalide (1 à 36 mois).' };
  if (price === null) return { error: 'invalid_price', message: 'Prix invalide.' };
  if (devices === null) return { error: 'invalid_devices', message: 'Nombre d’appareils invalide.' };
  const features = body.features && typeof body.features === 'object' ? body.features : (existing ? existing.features : { fr: [], ar: [], en: [] });
  const clean = {};
  for (const lang of ['fr', 'ar', 'en']) {
    const list = Array.isArray(features[lang]) ? features[lang] : [];
    clean[lang] = list.map((f) => String(f).slice(0, 120)).filter(Boolean).slice(0, 12);
  }
  return {
    names, months, price, devices, features: clean,
    popular: !!body.is_popular,
    active: body.is_active === undefined ? true : !!body.is_active,
    sort: v.int(body.sort_order, { min: 0, max: 99 }) || 0,
  };
}

router.post('/admin/plans', wrap(async (req, res) => {
  const slug = v.str(req.body.slug, { min: 2, max: 40 });
  if (!slug || !/^[a-z0-9-]+$/.test(slug)) return res.status(400).json({ error: 'invalid_slug', message: 'Identifiant invalide (a-z, 0-9, tirets).' });
  if (await get('SELECT 1 FROM plans WHERE slug = ?', [slug])) return res.status(409).json({ error: 'slug_taken', message: 'Cet identifiant existe déjà.' });
  const payload = planPayload(req.body, null);
  if (payload.error) return res.status(400).json(payload);
  const row = await get(`INSERT INTO plans (slug, name_fr, name_ar, name_en, months, price_centimes, devices, features, is_popular, is_active, sort_order)
    VALUES (?,?,?,?,?,?,?,?::jsonb,?,?,?) RETURNING *`,
    [slug, payload.names.fr, payload.names.ar, payload.names.en, payload.months, payload.price, payload.devices,
      JSON.stringify(payload.features), payload.popular, payload.active, payload.sort]);
  await audit(req.user.id, 'plan_created', 'plan', row.id, { slug });
  res.status(201).json({ plan: publicPlan(row) });
}));

router.patch('/admin/plans/:id', wrap(async (req, res) => {
  const existing = await get('SELECT * FROM plans WHERE id = ?', [req.params.id]);
  if (!existing) return res.status(404).json({ error: 'not_found', message: 'Forfait introuvable.' });
  const payload = planPayload(req.body, existing);
  if (payload.error) return res.status(400).json(payload);
  const row = await get(`UPDATE plans SET name_fr=?, name_ar=?, name_en=?, months=?, price_centimes=?, devices=?,
      features=?::jsonb, is_popular=?, is_active=?, sort_order=? WHERE id=? RETURNING *`,
    [payload.names.fr, payload.names.ar, payload.names.en, payload.months, payload.price, payload.devices,
      JSON.stringify(payload.features), payload.popular, payload.active, payload.sort, existing.id]);
  await audit(req.user.id, 'plan_updated', 'plan', existing.id, { price: payload.price });
  res.json({ plan: publicPlan(row) });
}));

router.delete('/admin/plans/:id', wrap(async (req, res) => {
  const existing = await get('SELECT * FROM plans WHERE id = ?', [req.params.id]);
  if (!existing) return res.status(404).json({ error: 'not_found', message: 'Forfait introuvable.' });
  await run('UPDATE plans SET is_active = false WHERE id = ?', [existing.id]);
  await audit(req.user.id, 'plan_deactivated', 'plan', existing.id, {});
  res.json({ ok: true });
}));

router.get('/admin/promos', wrap(async (req, res) => {
  res.json({ promos: await all('SELECT * FROM promos ORDER BY created_at DESC') });
}));

router.post('/admin/promos', wrap(async (req, res) => {
  const code = v.str(req.body.code, { min: 3, max: 30 });
  if (!code || !/^[A-Za-z0-9_-]+$/.test(code)) return res.status(400).json({ error: 'invalid_code', message: 'Code invalide (lettres, chiffres, tirets).' });
  const type = v.oneOf(req.body.type, ['percent', 'fixed']);
  const value = v.int(req.body.value, { min: 1, max: 1000000 });
  if (!type || value === null) return res.status(400).json({ error: 'invalid_promo', message: 'Type ou valeur invalide.' });
  if (type === 'percent' && value > 100) return res.status(400).json({ error: 'invalid_promo', message: 'Le pourcentage doit être ≤ 100.' });
  const upper = code.toUpperCase();
  if (await get('SELECT 1 FROM promos WHERE code = ?', [upper])) return res.status(409).json({ error: 'code_taken', message: 'Ce code existe déjà.' });
  const row = await get(`INSERT INTO promos (code, type, value, min_total_centimes, max_uses, expires_at, is_active)
    VALUES (?,?,?,?,?,?,?) RETURNING *`,
    [upper, type, value, v.int(req.body.min_total_centimes, { min: 0 }) || 0, v.int(req.body.max_uses, { min: 0 }) || 0,
      v.dateISO(req.body.expires_at), req.body.is_active === false ? false : true]);
  await audit(req.user.id, 'promo_created', 'promo', row.id, { code: upper });
  res.status(201).json({ promo: row });
}));

router.patch('/admin/promos/:id', wrap(async (req, res) => {
  const promo = await get('SELECT * FROM promos WHERE id = ?', [req.params.id]);
  if (!promo) return res.status(404).json({ error: 'not_found', message: 'Code introuvable.' });
  const isActive = req.body.is_active === undefined ? promo.is_active : !!req.body.is_active;
  const maxUses = req.body.max_uses !== undefined ? v.int(req.body.max_uses, { min: 0 }) : promo.max_uses;
  if (maxUses === null) return res.status(400).json({ error: 'invalid_promo', message: 'Limite invalide.' });
  const expires = req.body.expires_at !== undefined ? v.dateISO(req.body.expires_at) : promo.expires_at;
  const row = await get('UPDATE promos SET is_active = ?, max_uses = ?, expires_at = ? WHERE id = ? RETURNING *',
    [isActive, maxUses, expires, promo.id]);
  await audit(req.user.id, 'promo_updated', 'promo', promo.id, { isActive, maxUses });
  res.json({ promo: row });
}));

router.get('/admin/subscriptions', wrap(async (req, res) => {
  await sweepExpirations();
  const rows = await all(`SELECT s.*, COALESCE(u.email, s.customer_email) AS email, COALESCE(u.full_name, '—') AS full_name
    FROM subscriptions s LEFT JOIN users u ON u.id = s.user_id ORDER BY s.ends_at DESC LIMIT 200`);
  res.json({ subscriptions: rows });
}));

const SETTING_KEYS = ['site_name', 'tagline', 'whatsapp_number', 'support_email', 'support_hours', 'currency',
  'hero', 'features', 'devices', 'faq', 'testimonials', 'payments', 'bank', 'gateway_note', 'legal_notice'];

async function readSettings() {
  const out = {};
  for (const key of SETTING_KEYS) out[key] = await getSetting(key, null);
  return out;
}

router.get('/admin/settings', wrap(async (req, res) => {
  res.json({ settings: await readSettings(), keys: SETTING_KEYS });
}));

router.patch('/admin/settings', wrap(async (req, res) => {
  const body = req.body || {};
  const unknown = Object.keys(body).filter((k) => !SETTING_KEYS.includes(k));
  if (unknown.length) return res.status(400).json({ error: 'unknown_keys', message: `Clés inconnues : ${unknown.join(', ')}` });
  if (body.whatsapp_number !== undefined && !v.phone(body.whatsapp_number)) {
    return res.status(400).json({ error: 'invalid_whatsapp', message: 'Numéro WhatsApp invalide.' });
  }
  if (body.site_name !== undefined && !v.str(body.site_name, { min: 2, max: 60 })) {
    return res.status(400).json({ error: 'invalid_site_name', message: 'Nom du site invalide.' });
  }
  if (body.payments !== undefined) {
    const p = body.payments || {};
    body.payments = { bank_transfer: !!p.bank_transfer, cash_on_delivery: !!p.cash_on_delivery, gateway: !!p.gateway };
  }
  for (const [key, value] of Object.entries(body)) await setSetting(key, value);
  await audit(req.user.id, 'settings_updated', 'settings', null, { keys: Object.keys(body) });
  res.json({ settings: await readSettings() });
}));

router.get('/admin/notifications', wrap(async (req, res) => {
  const rows = await all('SELECT * FROM notifications ORDER BY created_at DESC LIMIT 50');
  res.json({ notifications: rows, unread: rows.filter((r) => !r.is_read).length });
}));

router.post('/admin/notifications/read', wrap(async (req, res) => {
  await run('UPDATE notifications SET is_read = true');
  res.json({ ok: true });
}));

router.get('/admin/audit', wrap(async (req, res) => {
  res.json({ entries: await all('SELECT * FROM audit_log ORDER BY created_at DESC LIMIT 100') });
}));

module.exports = router;
