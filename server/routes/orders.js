const express = require('express');
const { getSetting } = require('../db');
const v = require('../validate');
const { planById, createOrder, orderById, publicOrder, PAYMENT_METHODS, invoiceData, sweepExpirations } = require('../lib');
const { buildInvoicePdf } = require('../pdf');
const wrap = require('../wrap');

const router = express.Router();

router.post('/orders', wrap(async (req, res) => {
  await sweepExpirations();
  const plan = await planById(String(req.body.plan_id || ''));
  if (!plan || !plan.is_active) return res.status(404).json({ error: 'plan_not_found', message: 'Forfait indisponible.' });

  const name = v.str(req.body.customer_name, { min: 2, max: 120 });
  const email = v.email(req.body.customer_email);
  const whatsapp = v.phone(req.body.customer_whatsapp);
  const paymentMethod = v.oneOf(req.body.payment_method, PAYMENT_METHODS);
  const promoCode = req.body.promo_code ? v.str(req.body.promo_code, { min: 2, max: 30 }) : null;

  if (!name) return res.status(400).json({ error: 'invalid_name', message: 'Merci d’indiquer votre nom complet.' });
  if (!email) return res.status(400).json({ error: 'invalid_email', message: 'Adresse e-mail invalide.' });
  if (!whatsapp) return res.status(400).json({ error: 'invalid_whatsapp', message: 'Numéro WhatsApp invalide (ex : +212661234567).' });
  if (!paymentMethod) return res.status(400).json({ error: 'invalid_payment_method', message: 'Choisissez un mode de paiement.' });

  const payments = await getSetting('payments', {});
  if (paymentMethod === 'bank_transfer' && !payments.bank_transfer) {
    return res.status(400).json({ error: 'payment_disabled', message: 'Le virement bancaire est momentanément indisponible.' });
  }
  if (paymentMethod === 'cash_on_delivery' && !payments.cash_on_delivery) {
    return res.status(400).json({ error: 'payment_disabled', message: 'Le paiement à la livraison est désactivé.' });
  }
  if (paymentMethod === 'gateway' && !payments.gateway) {
    return res.status(400).json({ error: 'payment_disabled', message: 'Le paiement en ligne n’est pas encore activé.' });
  }

  try {
    const { orderId, guestToken } = await createOrder({
      user: req.user, plan, customer: { name, email, whatsapp }, paymentMethod, promoCode,
    });
    const order = await orderById(orderId);
    res.status(201).json({ order: publicOrder(order), token: guestToken });
  } catch (err) {
    const messages = {
      promo_invalid: 'Code promo invalide.', promo_inactive: 'Code promo inactif.',
      promo_expired: 'Code promo expiré.', promo_exhausted: 'Code promo épuisé.',
      promo_min_total: 'Code promo non applicable à ce forfait.',
    };
    res.status(400).json({ error: err.code || 'order_failed', message: messages[err.code] || 'Impossible de créer la commande.' });
  }
}));

router.get('/orders/:id/invoice', wrap(async (req, res) => {
  const order = await orderById(req.params.id);
  if (!order) return res.status(404).json({ error: 'order_not_found', message: 'Commande introuvable.' });
  const token = String(req.query.token || '');
  const isGuest = token && order.guest_token && token === order.guest_token;
  const isOwner = req.user && (order.user_id === req.user.id || order.customer_email === req.user.email);
  const isAdmin = req.user && req.user.role === 'admin';
  if (!isGuest && !isOwner && !isAdmin) return res.status(403).json({ error: 'forbidden', message: 'Accès refusé.' });
  const pdf = buildInvoicePdf(await invoiceData(order));
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="facture-${order.id}.pdf"`);
  res.send(pdf);
}));

module.exports = router;
