const crypto = require('crypto');
const { all, get, run, getSetting, audit } = require('./db');

const ORDER_STATUSES = ['pending', 'paid', 'activated', 'expired', 'cancelled'];
const PAYMENT_METHODS = ['bank_transfer', 'cash_on_delivery', 'gateway'];

// Transitions autorisées. Tout le reste est refusé côté serveur.
const TRANSITIONS = {
  pending: ['paid', 'cancelled'],
  paid: ['activated', 'cancelled'],
  activated: ['expired'],
  expired: [],
  cancelled: [],
};

function formatMAD(centimes) {
  const value = (Number(centimes) || 0) / 100;
  return `${value.toFixed(2).replace('.', ',')} MAD`;
}

function addMonths(date, months) {
  const d = new Date(date);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + Number(months));
  const daysInMonth = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, daysInMonth));
  return d;
}

async function newOrderId() {
  const year = new Date().getUTCFullYear();
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 20; attempt += 1) {
    let suffix = '';
    for (const b of crypto.randomBytes(5)) suffix += alphabet[b % alphabet.length];
    const id = `CMD-${year}-${suffix}`;
    if (!(await get('SELECT 1 FROM orders WHERE id = ?', [id]))) return id;
  }
  throw new Error('order_id_generation_failed');
}

function publicPlan(row) {
  return {
    id: row.id,
    slug: row.slug,
    names: { fr: row.name_fr, ar: row.name_ar, en: row.name_en },
    months: row.months,
    price_centimes: row.price_centimes,
    devices: row.devices,
    features: row.features || { fr: [], ar: [], en: [] },
    is_popular: !!row.is_popular,
    is_active: !!row.is_active,
    sort_order: row.sort_order,
  };
}

async function activePlans() {
  const rows = await all('SELECT * FROM plans WHERE is_active = true ORDER BY sort_order ASC, months ASC');
  return rows.map(publicPlan);
}

async function planById(id) {
  const row = await get('SELECT * FROM plans WHERE id = ?', [id]);
  return row ? publicPlan(row) : null;
}

async function evaluatePromo(code, subtotalCentimes) {
  const clean = String(code || '').trim().toUpperCase();
  if (!clean) return { promo: null, discount_centimes: 0 };
  const promo = await get('SELECT * FROM promos WHERE code = ?', [clean]);
  if (!promo) throw Object.assign(new Error('promo_invalid'), { code: 'promo_invalid' });
  if (!promo.is_active) throw Object.assign(new Error('promo_inactive'), { code: 'promo_inactive' });
  if (promo.expires_at && new Date(promo.expires_at) < new Date()) {
    throw Object.assign(new Error('promo_expired'), { code: 'promo_expired' });
  }
  if (promo.max_uses > 0 && promo.uses >= promo.max_uses) {
    throw Object.assign(new Error('promo_exhausted'), { code: 'promo_exhausted' });
  }
  if (subtotalCentimes < promo.min_total_centimes) {
    throw Object.assign(new Error('promo_min_total'), { code: 'promo_min_total' });
  }
  let discount = promo.type === 'percent'
    ? Math.round(subtotalCentimes * promo.value / 100)
    : promo.value;
  discount = Math.min(discount, subtotalCentimes);
  return { promo, discount_centimes: discount };
}

async function createOrder({ user, plan, customer, paymentMethod, promoCode }) {
  const subtotal = plan.price_centimes;
  let promo = null;
  let discount = 0;
  if (promoCode) {
    const result = await evaluatePromo(promoCode, subtotal);
    promo = result.promo;
    discount = result.discount_centimes;
  }
  const id = await newOrderId();
  const guestToken = crypto.randomBytes(24).toString('base64url');
  const total = subtotal - discount;
  const snapshot = { name: plan.names, months: plan.months, price_centimes: plan.price_centimes, devices: plan.devices };

  await run(`INSERT INTO orders (id, user_id, plan_id, plan_snapshot, customer_name, customer_email, customer_whatsapp,
      subtotal_centimes, discount_centimes, total_centimes, promo_code, payment_method, status, guest_token)
    VALUES (?,?,?,?::jsonb,?,?,?,?,?,?,?,?,?,?)`, [
    id, user ? user.id : null, plan.id, JSON.stringify(snapshot),
    customer.name, customer.email, customer.whatsapp,
    subtotal, discount, total, promo ? promo.code : null, paymentMethod, 'pending', guestToken,
  ]);
  if (promo) await run('UPDATE promos SET uses = uses + 1 WHERE id = ?', [promo.id]);

  await run('INSERT INTO notifications (type, order_id, message) VALUES (?,?,?)',
    ['order_created', id, `Nouvelle commande ${id} — ${customer.name} — ${formatMAD(total)}`]);
  await audit(user ? user.id : null, 'order_created', 'order', id, { total_centimes: total, payment_method: paymentMethod });

  return { orderId: id, guestToken };
}

async function orderById(id) {
  const row = await get('SELECT * FROM orders WHERE id = ?', [id]);
  if (!row) return null;
  return {
    ...row,
    plan_snapshot: row.plan_snapshot || {},
    subtotal: formatMAD(row.subtotal_centimes),
    discount: formatMAD(row.discount_centimes),
    total: formatMAD(row.total_centimes),
  };
}

function publicOrder(row) {
  return {
    id: row.id,
    status: row.status,
    plan: row.plan_snapshot,
    customer: { name: row.customer_name, email: row.customer_email, whatsapp: row.customer_whatsapp },
    subtotal_centimes: row.subtotal_centimes,
    discount_centimes: row.discount_centimes,
    total_centimes: row.total_centimes,
    promo_code: row.promo_code,
    payment_method: row.payment_method,
    payment_reference: row.payment_reference,
    created_at: row.created_at,
    paid_at: row.paid_at,
    activated_at: row.activated_at,
  };
}

async function createSubscriptionForOrder(order, adminId) {
  const months = Number(order.plan_snapshot.months) || 1;
  const now = new Date();
  const ends = addMonths(now, months);
  let userId = order.user_id;
  if (!userId) {
    const owner = await get('SELECT id FROM users WHERE email = ?', [String(order.customer_email).toLowerCase()]);
    if (owner) userId = owner.id;
  }
  const row = await get(`INSERT INTO subscriptions (user_id, customer_email, order_id, plan_id, status, starts_at, ends_at, devices)
    VALUES (?,?,?,?,?,?,?,?) RETURNING id, ends_at`,
    [userId, String(order.customer_email).toLowerCase(), order.id, order.plan_id, 'active', now, ends,
      Number(order.plan_snapshot.devices) || 1]);
  await audit(adminId, 'subscription_created', 'subscription', row.id, { order_id: order.id, ends_at: row.ends_at });
  return row;
}

async function setOrderStatus(orderId, nextStatus, { adminId, paymentReference, adminNote } = {}) {
  const order = await get('SELECT * FROM orders WHERE id = ?', [orderId]);
  if (!order) throw Object.assign(new Error('order_not_found'), { code: 'order_not_found' });
  order.plan_snapshot = order.plan_snapshot || {};
  if (!TRANSITIONS[order.status] || !TRANSITIONS[order.status].includes(nextStatus)) {
    throw Object.assign(new Error('invalid_transition'), { code: 'invalid_transition' });
  }

  if (nextStatus === 'paid') {
    if (!paymentReference || String(paymentReference).trim().length < 3) {
      throw Object.assign(new Error('payment_reference_required'), { code: 'payment_reference_required' });
    }
    await run(`UPDATE orders SET status = 'paid', payment_reference = ?, admin_note = COALESCE(?, admin_note),
      paid_at = now(), updated_at = now() WHERE id = ?`, [String(paymentReference).trim(), adminNote || null, orderId]);
    await audit(adminId, 'order_paid', 'order', orderId, { payment_reference: paymentReference });
  } else if (nextStatus === 'activated') {
    const sub = await createSubscriptionForOrder(order, adminId);
    await run(`UPDATE orders SET status = 'activated', activated_at = now(), admin_note = COALESCE(?, admin_note),
      updated_at = now() WHERE id = ?`, [adminNote || null, orderId]);
    await audit(adminId, 'order_activated', 'order', orderId, { subscription_id: sub.id });
    await run('INSERT INTO notifications (type, order_id, message) VALUES (?,?,?)',
      ['subscription_activated', orderId,
        `Abonnement activé pour ${order.customer_email} — expire le ${new Date(sub.ends_at).toISOString().slice(0, 10)}`]);
  } else if (nextStatus === 'expired') {
    await run("UPDATE subscriptions SET status = 'expired' WHERE order_id = ? AND status = 'active'", [orderId]);
    await run("UPDATE orders SET status = 'expired', updated_at = now() WHERE id = ?", [orderId]);
    await audit(adminId, 'order_expired', 'order', orderId, {});
  } else if (nextStatus === 'cancelled') {
    if (order.promo_code) {
      await run('UPDATE promos SET uses = GREATEST(uses - 1, 0) WHERE code = ?', [order.promo_code]);
    }
    await run(`UPDATE orders SET status = 'cancelled', admin_note = COALESCE(?, admin_note), updated_at = now() WHERE id = ?`,
      [adminNote || null, orderId]);
    await audit(adminId, 'order_cancelled', 'order', orderId, {});
  }
  return orderById(orderId);
}

async function sweepExpirations() {
  const expired = await all("SELECT id, order_id FROM subscriptions WHERE status = 'active' AND ends_at < now()");
  for (const sub of expired) {
    await run("UPDATE subscriptions SET status = 'expired' WHERE id = ?", [sub.id]);
    await run("UPDATE orders SET status = 'expired', updated_at = now() WHERE id = ? AND status = 'activated'", [sub.order_id]);
  }
  return expired.length;
}

async function invoiceData(order) {
  const siteName = await getSetting('site_name', 'Premium IPTV');
  const snapshot = order.plan_snapshot || {};
  const label = snapshot.name ? snapshot.name.fr : 'Abonnement IPTV';
  const statusLabels = { pending: 'En attente de paiement', paid: 'Payée', activated: 'Activée', expired: 'Expirée', cancelled: 'Annulée' };
  const methodLabels = { bank_transfer: 'Virement bancaire', cash_on_delivery: 'Paiement à la livraison', gateway: 'Paiement en ligne' };
  return {
    number: order.id,
    date: new Date(order.created_at).toLocaleDateString('fr-FR'),
    customer: { name: order.customer_name, email: order.customer_email, whatsapp: order.customer_whatsapp },
    items: [{
      label: `${label} (${snapshot.months || 1} mois)`,
      detail: `${snapshot.devices || 1} appareil(s) simultané(s)`,
      amount: formatMAD(order.total_centimes + order.discount_centimes),
    }],
    subtotal: formatMAD(order.subtotal_centimes),
    discount: formatMAD(order.discount_centimes),
    total: formatMAD(order.total_centimes),
    status: statusLabels[order.status] || order.status,
    paymentMethod: methodLabels[order.payment_method] || order.payment_method,
    siteName,
    siteEmail: await getSetting('support_email', ''),
    sitePhone: await getSetting('whatsapp_number', ''),
    footerNote: 'TVA non applicable. Document émis par la boutique.',
  };
}

module.exports = {
  ORDER_STATUSES, PAYMENT_METHODS, TRANSITIONS, formatMAD, addMonths, newOrderId,
  publicPlan, activePlans, planById, evaluatePromo, createOrder, orderById, publicOrder,
  setOrderStatus, sweepExpirations, invoiceData,
};
