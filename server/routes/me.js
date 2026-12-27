const express = require('express');
const { all, get, run } = require('../db');
const { requireAuth } = require('../auth');
const { planById, createOrder, orderById, publicOrder, publicPlan, formatMAD, sweepExpirations } = require('../lib');
const wrap = require('../wrap');

const router = express.Router();
router.use('/me', requireAuth);

router.get('/me/subscriptions', wrap(async (req, res) => {
  await sweepExpirations();
  const rows = await all(`SELECT * FROM subscriptions WHERE user_id = ? OR lower(customer_email) = lower(?)
    ORDER BY ends_at DESC`, [req.user.id, req.user.email]);
  const now = Date.now();
  const out = [];
  for (const s of rows) {
    const planRow = await get('SELECT * FROM plans WHERE id = ?', [s.plan_id]);
    out.push({
      id: s.id,
      order_id: s.order_id,
      plan: planRow ? publicPlan(planRow) : { names: { fr: 'Forfait', ar: 'عرض', en: 'Plan' }, months: 1, devices: s.devices, features: {} },
      status: s.status,
      starts_at: s.starts_at,
      ends_at: s.ends_at,
      devices: s.devices,
      days_left: Math.max(0, Math.ceil((new Date(s.ends_at).getTime() - now) / 86400000)),
    });
  }
  res.json({ subscriptions: out });
}));

router.get('/me/orders', wrap(async (req, res) => {
  await sweepExpirations();
  const rows = await all('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC', [req.user.id]);
  const orders = [];
  for (const o of rows) {
    const full = await orderById(o.id);
    orders.push({
      ...publicOrder(full),
      subtotal: formatMAD(full.subtotal_centimes),
      discount: formatMAD(full.discount_centimes),
      total: formatMAD(full.total_centimes),
    });
  }
  res.json({ orders });
}));

router.post('/me/orders/:id/renew', wrap(async (req, res) => {
  const previous = await orderById(req.params.id);
  if (!previous) return res.status(404).json({ error: 'order_not_found', message: 'Commande introuvable.' });
  if (previous.user_id !== req.user.id) return res.status(403).json({ error: 'forbidden', message: 'Accès refusé.' });
  const plan = await planById(previous.plan_id);
  if (!plan || !plan.is_active) return res.status(409).json({ error: 'plan_unavailable', message: 'Ce forfait n’est plus disponible.' });
  const { orderId, guestToken } = await createOrder({
    user: req.user,
    plan,
    customer: { name: req.user.full_name, email: req.user.email, whatsapp: req.user.whatsapp || previous.customer_whatsapp },
    paymentMethod: previous.payment_method,
    promoCode: null,
  });
  await run('UPDATE orders SET renew_of_order_id = ? WHERE id = ?', [previous.id, orderId]);
  const order = await orderById(orderId);
  res.status(201).json({ order: publicOrder(order), token: guestToken });
}));

router.get('/me/summary', wrap(async (req, res) => {
  await sweepExpirations();
  const subs = await all('SELECT * FROM subscriptions WHERE user_id = ? OR lower(customer_email) = lower(?)', [req.user.id, req.user.email]);
  const active = subs.filter((s) => s.status === 'active').sort((a, b) => new Date(a.ends_at) - new Date(b.ends_at));
  const countRow = await get('SELECT COUNT(*) AS c FROM orders WHERE user_id = ?', [req.user.id]);
  res.json({
    active_count: active.length,
    next_expiry: active[0] ? active[0].ends_at : null,
    orders_count: Number(countRow.c),
  });
}));

module.exports = router;
