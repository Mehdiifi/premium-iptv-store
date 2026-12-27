import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useI18n, formatMAD } from '../i18n';
import { useStore } from '../store';
import { api } from '../api';
import { Icon } from '../components/Icons';
import { Alert, Spinner } from '../components/ui';

export default function Checkout() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { t, tl, lang } = useI18n();
  const { plans, settings, user } = useStore();
  const plan = plans.find((p) => p.slug === slug);

  const payments = settings?.payments || { bank_transfer: true, cash_on_delivery: false, gateway: false };
  const methods = useMemo(() => {
    const list = [];
    if (payments.bank_transfer) list.push({ id: 'bank_transfer', icon: 'bank', title: t('checkout.bank'), desc: t('checkout.bankDesc') });
    if (payments.cash_on_delivery) list.push({ id: 'cash_on_delivery', icon: 'wallet', title: t('checkout.cod'), desc: t('checkout.codDesc') });
    if (payments.gateway) list.push({ id: 'gateway', icon: 'card', title: t('checkout.gateway'), desc: t('checkout.gatewayDesc') });
    return list;
  }, [payments, t]);

  const [form, setForm] = useState({
    customer_name: user?.full_name || '',
    customer_email: user?.email || '',
    customer_whatsapp: user?.whatsapp || '',
    payment_method: 'bank_transfer',
    promo_code: '',
  });
  const [promo, setPromo] = useState(null);
  const [promoError, setPromoError] = useState('');
  const [promoBusy, setPromoBusy] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user) {
      setForm((f) => ({
        ...f,
        customer_name: f.customer_name || user.full_name || '',
        customer_email: f.customer_email || user.email || '',
        customer_whatsapp: f.customer_whatsapp || user.whatsapp || '',
      }));
    }
  }, [user]);

  useEffect(() => {
    if (methods.length && !methods.find((m) => m.id === form.payment_method)) {
      setForm((f) => ({ ...f, payment_method: methods[0].id }));
    }
  }, [methods, form.payment_method]);

  if (!plan) {
    return (
      <div className="section py-24 text-center">
        <p className="text-slate-400">{t('common.loading')}</p>
        <Link to="/abonnements" className="btn-ghost mt-4">{t('nav.plans')}</Link>
      </div>
    );
  }

  const discount = promo?.discount_centimes || 0;
  const total = Math.max(0, plan.price_centimes - discount);

  function update(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
    if (field === 'promo_code') { setPromo(null); setPromoError(''); }
  }

  async function applyPromo() {
    if (!form.promo_code.trim()) return;
    setPromoBusy(true); setPromoError('');
    try {
      const data = await api.post('/promo/validate', { code: form.promo_code, plan_id: plan.id });
      setPromo(data);
    } catch (err) {
      setPromoError(err.message);
      setPromo(null);
    } finally { setPromoBusy(false); }
  }

  async function submit(e) {
    e.preventDefault();
    setError(''); setBusy(true);
    try {
      const data = await api.post('/orders', {
        plan_id: plan.id,
        customer_name: form.customer_name,
        customer_email: form.customer_email,
        customer_whatsapp: form.customer_whatsapp,
        payment_method: form.payment_method,
        promo_code: promo?.code || null,
      });
      navigate(`/commande/${data.order.id}?token=${encodeURIComponent(data.token)}`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="section py-12">
      <div className="mb-8">
        <Link to="/abonnements" className="text-sm text-slate-400 hover:text-white">← {t('nav.plans')}</Link>
        <h1 className="mt-3 font-display text-3xl font-extrabold text-white sm:text-4xl">{t('checkout.title')}</h1>
        <p className="mt-2 text-sm text-slate-400">{t('checkout.subtitle')}</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr] lg:items-start">
        <form onSubmit={submit} className="space-y-5">
          <div className="glass p-6">
            <h2 className="mb-4 flex items-center gap-2 font-display text-lg font-bold text-white">
              <span className="grid h-6 w-6 place-items-center rounded-full bg-brand-500/20 text-xs text-brand-300">1</span>
              {t('checkout.contactTitle')}
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="label" htmlFor="name">{t('common.name')}</label>
                <input id="name" className="input" required minLength={2} value={form.customer_name}
                  onChange={(e) => update('customer_name', e.target.value)} placeholder="Mehdi Tahiri" autoComplete="name" />
              </div>
              <div>
                <label className="label" htmlFor="email">{t('common.email')}</label>
                <input id="email" type="email" className="input" required value={form.customer_email}
                  onChange={(e) => update('customer_email', e.target.value)} placeholder="vous@exemple.com" autoComplete="email" dir="ltr" />
              </div>
              <div>
                <label className="label" htmlFor="whatsapp">{t('common.whatsapp')}</label>
                <input id="whatsapp" type="tel" className="input" required value={form.customer_whatsapp}
                  onChange={(e) => update('customer_whatsapp', e.target.value)} placeholder="+212661234567" autoComplete="tel" dir="ltr" />
                <p className="mt-1.5 text-[11px] text-slate-500">{t('checkout.whatsappHint')}</p>
              </div>
            </div>
          </div>

          <div className="glass p-6">
            <h2 className="mb-4 flex items-center gap-2 font-display text-lg font-bold text-white">
              <span className="grid h-6 w-6 place-items-center rounded-full bg-brand-500/20 text-xs text-brand-300">2</span>
              {t('checkout.paymentTitle')}
            </h2>
            <div className="space-y-2.5">
              {methods.map((m) => (
                <label key={m.id} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition ${form.payment_method === m.id ? 'border-brand-400/60 bg-brand-500/[0.08]' : 'border-white/10 bg-white/[0.02] hover:border-white/20'}`}>
                  <input type="radio" name="payment" value={m.id} checked={form.payment_method === m.id}
                    onChange={() => update('payment_method', m.id)} className="mt-1 h-4 w-4 accent-violet-500" />
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/[0.05] text-brand-300"><Icon name={m.icon} size={17} /></span>
                  <span>
                    <span className="block text-sm font-semibold text-white">{m.title}</span>
                    <span className="mt-0.5 block text-xs text-slate-400">{m.desc}</span>
                  </span>
                </label>
              ))}
              {!payments.gateway && (
                <div className="flex items-center gap-3 rounded-xl border border-dashed border-white/10 p-4 opacity-60">
                  <span className="grid h-9 w-9 place-items-center rounded-lg bg-white/[0.03] text-slate-500"><Icon name="card" size={17} /></span>
                  <span>
                    <span className="block text-sm font-semibold text-slate-300">{t('checkout.gateway')}</span>
                    <span className="text-xs text-slate-500">{t('checkout.gatewaySoon')}</span>
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="glass p-6">
            <h2 className="mb-4 flex items-center gap-2 font-display text-lg font-bold text-white">
              <span className="grid h-6 w-6 place-items-center rounded-full bg-brand-500/20 text-xs text-brand-300">3</span>
              {t('checkout.promo')}
            </h2>
            <div className="flex gap-2">
              <input className="input" placeholder={t('checkout.promoPlaceholder')} value={form.promo_code}
                onChange={(e) => update('promo_code', e.target.value.toUpperCase())} dir="ltr" />
              <button type="button" onClick={applyPromo} className="btn-ghost shrink-0" disabled={promoBusy || !form.promo_code}>
                {promoBusy ? '…' : t('checkout.apply')}
              </button>
            </div>
            {promoError && <div className="mt-3"><Alert kind="error">{promoError}</Alert></div>}
            {promo && (
              <div className="mt-3 flex items-center justify-between rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-3 py-2 text-sm text-emerald-200">
                <span>{t('checkout.promoApplied', { code: promo.code })}</span>
                <button type="button" onClick={() => { setPromo(null); update('promo_code', ''); }} className="text-xs underline">{t('checkout.remove')}</button>
              </div>
            )}
          </div>

          {error && <Alert kind="error">{error}</Alert>}

          <button type="submit" className="btn-primary w-full py-4 text-base" disabled={busy}>
            {busy ? t('checkout.submitting') : t('checkout.submit')} <Icon name="arrow" size={18} />
          </button>
          <p className="text-center text-[11px] text-slate-500">{t('checkout.terms')}</p>
        </form>

        <aside className="glass sticky top-24 p-6">
          <h2 className="mb-4 font-display text-lg font-bold text-white">{t('checkout.summary')}</h2>
          <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-4">
            <div>
              <p className="font-semibold text-white">{tl(plan.names)}</p>
              <p className="text-xs text-slate-500">{plan.months} {t('common.months')} · {plan.devices} {t('common.devices')}</p>
            </div>
            <p className="font-semibold text-white">{formatMAD(plan.price_centimes, lang)}</p>
          </div>
          <div className="space-y-2 py-4 text-sm">
            <div className="flex justify-between text-slate-400"><span>{t('checkout.subtotal')}</span><span>{formatMAD(plan.price_centimes, lang)}</span></div>
            {discount > 0 && <div className="flex justify-between text-emerald-300"><span>{t('checkout.discount')} ({promo.code})</span><span>-{formatMAD(discount, lang)}</span></div>}
            <div className="flex justify-between border-t border-white/10 pt-3 text-base font-bold text-white">
              <span>{t('checkout.total')}</span><span>{formatMAD(total, lang)}</span>
            </div>
          </div>
          <ul className="space-y-2 border-t border-white/10 pt-4 text-xs text-slate-400">
            {['4K / FHD', lang === 'ar' ? 'تفعيل سريع' : lang === 'en' ? 'Fast activation' : 'Activation rapide', lang === 'ar' ? 'دعم واتساب' : lang === 'en' ? 'WhatsApp support' : 'Support WhatsApp'].map((x) => (
              <li key={x} className="flex items-center gap-2"><Icon name="check" size={13} className="text-emerald-400" />{x}</li>
            ))}
          </ul>
          <div className="mt-5 flex items-center gap-2 rounded-lg bg-white/[0.03] px-3 py-2.5 text-[11px] text-slate-400">
            <Icon name="shield" size={14} className="text-brand-400" />
            <span>{t('checkout.secure')} — {t('checkout.secureText')}</span>
          </div>
        </aside>
      </div>
    </div>
  );
}
