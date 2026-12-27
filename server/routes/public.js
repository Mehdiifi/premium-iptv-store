const express = require('express');
const { getSetting } = require('../db');
const { activePlans, planById, evaluatePromo, orderById, publicOrder, formatMAD, sweepExpirations } = require('../lib');
const wrap = require('../wrap');

const router = express.Router();

router.get('/plans', wrap(async (req, res) => {
  res.json({ plans: await activePlans() });
}));

router.get('/settings/public', wrap(async (req, res) => {
  const payments = await getSetting('payments', { bank_transfer: true, cash_on_delivery: false, gateway: false });
  res.json({
    site_name: await getSetting('site_name', 'Premium IPTV'),
    tagline: await getSetting('tagline', ''),
    whatsapp_number: await getSetting('whatsapp_number', ''),
    support_email: await getSetting('support_email', ''),
    support_hours: await getSetting('support_hours', ''),
    currency: await getSetting('currency', 'MAD'),
    hero: await getSetting('hero', {}),
    features: await getSetting('features', []),
    devices: await getSetting('devices', []),
    faq: await getSetting('faq', []),
    testimonials: await getSetting('testimonials', []),
    payments,
    bank: payments.bank_transfer ? await getSetting('bank', {}) : null,
    gateway_note: await getSetting('gateway_note', ''),
    legal_notice: await getSetting('legal_notice', ''),
  });
}));

router.post('/promo/validate', wrap(async (req, res) => {
  const plan = await planById(String(req.body.plan_id || ''));
  if (!plan) return res.status(404).json({ error: 'plan_not_found', message: 'Forfait introuvable.' });
  try {
    const { promo, discount_centimes } = await evaluatePromo(req.body.code, plan.price_centimes);
    if (!promo) return res.status(400).json({ error: 'promo_invalid', message: 'Code promo invalide.' });
    return res.json({
      code: promo.code, type: promo.type, value: promo.value,
      discount_centimes,
      discount: formatMAD(discount_centimes),
      total_centimes: plan.price_centimes - discount_centimes,
      total: formatMAD(plan.price_centimes - discount_centimes),
    });
  } catch (err) {
    const messages = {
      promo_invalid: 'Code promo invalide.',
      promo_inactive: 'Ce code promo n’est plus actif.',
      promo_expired: 'Ce code promo a expiré.',
      promo_exhausted: 'Ce code promo a atteint sa limite d’utilisation.',
      promo_min_total: 'Ce code promo ne s’applique pas à ce forfait.',
    };
    return res.status(400).json({ error: err.code || 'promo_invalid', message: messages[err.code] || 'Code promo invalide.' });
  }
}));

router.get('/orders/:id/confirmation', wrap(async (req, res) => {
  await sweepExpirations();
  const order = await orderById(req.params.id);
  if (!order) return res.status(404).json({ error: 'order_not_found', message: 'Commande introuvable.' });
  const token = String(req.query.token || '');
  const isGuest = token && order.guest_token && token === order.guest_token;
  const isOwner = req.user && (order.user_id === req.user.id || order.customer_email === req.user.email);
  const isAdmin = req.user && req.user.role === 'admin';
  if (!isGuest && !isOwner && !isAdmin) {
    return res.status(403).json({ error: 'forbidden', message: 'Accès à cette commande refusé.' });
  }
  const payments = await getSetting('payments', {});
  res.json({
    order: publicOrder(order),
    bank: order.payment_method === 'bank_transfer' && payments.bank_transfer ? await getSetting('bank', {}) : null,
    whatsapp_number: await getSetting('whatsapp_number', ''),
    site_name: await getSetting('site_name', 'Premium IPTV'),
    token: isGuest ? token : undefined,
  });
}));

module.exports = router;
