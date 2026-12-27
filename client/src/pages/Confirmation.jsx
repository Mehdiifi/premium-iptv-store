import React, { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useI18n, formatMAD, formatDate } from '../i18n';
import { useStore, whatsappLink } from '../store';
import { api } from '../api';
import { Icon } from '../components/Icons';
import { Alert, StatusPill, Spinner } from '../components/ui';

function CopyField({ label, value }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  async function copy() {
    try { await navigator.clipboard.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 1600); } catch { /* clipboard blocked */ }
  }
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-ink-900/60 px-3 py-2.5">
      <div className="min-w-0">
        <p className="text-[10px] uppercase tracking-wider text-slate-500">{label}</p>
        <p className="truncate text-sm font-medium text-white" dir="ltr">{value}</p>
      </div>
      <button onClick={copy} className="btn-ghost btn-sm shrink-0" type="button">
        <Icon name="copy" size={13} /> {copied ? t('common.copied') : t('common.copy')}
      </button>
    </div>
  );
}

export default function Confirmation() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const { t, tl, lang } = useI18n();
  const { user, settings } = useStore();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get(`/orders/${encodeURIComponent(id)}/confirmation${token ? `?token=${encodeURIComponent(token)}` : ''}`)
      .then(setData)
      .catch((err) => setError(err.message));
  }, [id, token]);

  if (error) {
    return (
      <div className="section py-24 text-center">
        <Alert kind="error">{error}</Alert>
        <Link to="/" className="btn-ghost mt-6">{t('confirmation.home')}</Link>
      </div>
    );
  }
  if (!data) return <div className="section py-24 text-center"><Spinner label={t('common.loading')} /></div>;

  const { order, bank } = data;
  const waMessage = `Bonjour, je viens de passer la commande ${order.id} — ${order.plan.name?.[lang] || order.plan.name?.fr} — ${formatMAD(order.total_centimes, lang)}. Voici le reçu :`;
  const invoiceHref = `/api/orders/${encodeURIComponent(order.id)}/invoice${token ? `?token=${encodeURIComponent(token)}` : ''}`;
  const steps = [
    { key: 'pending', label: t('status.pending') },
    { key: 'paid', label: t('status.paid') },
    { key: 'activated', label: t('status.activated') },
  ];
  const currentIndex = order.status === 'activated' || order.status === 'expired' ? 2 : order.status === 'paid' ? 1 : 0;

  return (
    <div className="section max-w-4xl py-12">
      <div className="text-center">
        <span className="mx-auto mb-5 grid h-16 w-16 place-items-center rounded-full bg-emerald-400/15 text-emerald-300">
          <Icon name="check" size={30} strokeWidth={2.4} />
        </span>
        <h1 className="font-display text-3xl font-extrabold text-white sm:text-4xl">{t('confirmation.title')}</h1>
        <p className="mt-2 text-sm text-slate-400">{t('confirmation.subtitle')}</p>
      </div>

      <div className="glass mt-8 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-white/[0.03] px-6 py-4">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-slate-500">{t('confirmation.orderNumber')}</p>
            <p className="font-display text-xl font-extrabold tracking-wide text-white" dir="ltr">{order.id}</p>
          </div>
          <StatusPill status={order.status} />
        </div>

        <div className="grid gap-6 p-6 sm:grid-cols-2">
          <div className="space-y-3 text-sm">
            <div className="flex justify-between"><span className="text-slate-400">{t('common.plan')}</span><span className="font-medium text-white">{order.plan.name?.[lang] || order.plan.name?.fr}</span></div>
            <div className="flex justify-between"><span className="text-slate-400">{t('common.date')}</span><span className="text-white">{formatDate(order.created_at, lang)}</span></div>
            <div className="flex justify-between"><span className="text-slate-400">{t('account.paymentStatus')}</span><span className="text-white">{t(`payment.${order.payment_method}`)}</span></div>
            <div className="flex justify-between border-t border-white/10 pt-3 text-base"><span className="text-slate-400">{t('common.total')}</span><span className="font-bold text-white">{formatMAD(order.total_centimes, lang)}</span></div>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">{t('confirmation.statusTitle')}</p>
            <ol className="space-y-3">
              {steps.map((s, i) => (
                <li key={s.key} className="flex items-center gap-3">
                  <span className={`grid h-6 w-6 place-items-center rounded-full text-[11px] font-bold ${i <= currentIndex ? 'bg-emerald-400/20 text-emerald-300' : 'bg-white/[0.06] text-slate-500'}`}>
                    {i < currentIndex ? '✓' : i + 1}
                  </span>
                  <span className={`text-sm ${i <= currentIndex ? 'text-white' : 'text-slate-500'}`}>{s.label}</span>
                </li>
              ))}
            </ol>
            {order.status === 'pending' && <p className="mt-3 text-[11px] text-amber-300/90">{t('confirmation.pendingNote')}</p>}
          </div>
        </div>

        {bank && (
          <div className="border-t border-white/10 bg-gradient-to-br from-violet-600/[0.08] to-blue-600/[0.05] p-6">
            <h2 className="mb-1 flex items-center gap-2 font-display text-lg font-bold text-white"><Icon name="bank" size={18} /> {t('confirmation.bankTitle')}</h2>
            <p className="mb-4 text-sm text-slate-400">{t('confirmation.bankInstructions')}</p>
            {bank.is_demo && (
              <p className="mb-4 rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs text-amber-200">
                {t('confirmation.bankDemo')}
              </p>
            )}
            <div className="grid gap-2 sm:grid-cols-2">
              {bank.bank_name && <CopyField label={t('confirmation.bankName')} value={bank.bank_name} />}
              {bank.account_name && <CopyField label={t('confirmation.accountName')} value={bank.account_name} />}
              {bank.rib && <CopyField label={t('confirmation.rib')} value={bank.rib} />}
              {bank.iban && <CopyField label={t('confirmation.iban')} value={bank.iban} />}
              <CopyField label={t('confirmation.motif')} value={order.id} />
              <CopyField label={t('common.amount')} value={formatMAD(order.total_centimes, lang)} />
            </div>
            {bank.note && <p className="mt-3 text-xs text-slate-500">{bank.note}</p>}
            <a href={whatsappLink(data.whatsapp_number, waMessage)} target="_blank" rel="noopener noreferrer" className="btn-primary mt-5 w-full sm:w-auto">
              <Icon name="whatsapp" size={18} /> {t('confirmation.whatsappCta')}
            </a>
          </div>
        )}
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="glass-soft p-5">
          <h3 className="mb-3 text-sm font-bold text-white">{t('confirmation.nextSteps')}</h3>
          <ol className="space-y-2 text-sm text-slate-400">
            <li className="flex gap-2"><span className="text-brand-400">1.</span>{t('confirmation.step1')}</li>
            <li className="flex gap-2"><span className="text-brand-400">2.</span>{t('confirmation.step2')}</li>
            <li className="flex gap-2"><span className="text-brand-400">3.</span>{t('confirmation.step3')}</li>
          </ol>
        </div>
        <div className="glass-soft flex flex-col justify-between p-5">
          <div>
            <h3 className="mb-2 text-sm font-bold text-white">{t('common.download')}</h3>
            <p className="text-sm text-slate-400">{t('confirmation.invoice')}</p>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <a href={invoiceHref} className="btn-ghost btn-sm"><Icon name="download" size={14} /> {t('confirmation.invoice')}</a>
            {!user && (
              <Link to={`/inscription?email=${encodeURIComponent(order.customer.email)}&name=${encodeURIComponent(order.customer.name)}`} className="btn-outline btn-sm">
                {t('confirmation.createAccount')}
              </Link>
            )}
            {user && <Link to="/compte" className="btn-outline btn-sm">{t('nav.account')}</Link>}
          </div>
        </div>
      </div>

      <p className="mt-6 text-center text-sm text-slate-500">
        {t('confirmation.support')}{' '}
        <a href={whatsappLink(data.whatsapp_number, `Bonjour, question sur la commande ${order.id}`)} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand-400 hover:underline">WhatsApp</a>
      </p>
    </div>
  );
}
