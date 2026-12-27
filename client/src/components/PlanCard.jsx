import React from 'react';
import { Link } from 'react-router-dom';
import { useI18n, formatMAD } from '../i18n';
import { Icon } from './Icons';

export default function PlanCard({ plan, monthlyBaseline, highlight = false }) {
  const { t, tl, lang } = useI18n();
  const name = tl(plan.names);
  const features = plan.features?.[lang] || plan.features?.fr || [];
  const perMonth = Math.round(plan.price_centimes / Math.max(1, plan.months));
  const save = monthlyBaseline && plan.months > 1
    ? Math.round((1 - (plan.price_centimes / plan.months) / monthlyBaseline) * 100)
    : 0;
  const popular = plan.is_popular;

  return (
    <div className={`relative flex flex-col rounded-2xl border p-6 transition duration-300 ${popular
      ? 'border-brand-400/50 bg-gradient-to-b from-brand-500/[0.14] to-white/[0.02] shadow-glow'
      : 'border-white/10 bg-white/[0.035] hover:border-white/20'} ${highlight ? 'lg:-mt-4 lg:pb-8' : ''} backdrop-blur-xl`}>
      {popular && (
        <span className="absolute -top-3 start-6 rounded-full bg-gradient-to-r from-violet-500 to-blue-500 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-white shadow-glow">
          {t('plan.popular')}
        </span>
      )}
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <h3 className="font-display text-xl font-bold text-white">{name}</h3>
        {plan.months > 1 && save > 0 && (
          <span className="rounded-full bg-emerald-400/10 px-2 py-0.5 text-[11px] font-bold text-emerald-300">
            {t('plan.save', { percent: save })}
          </span>
        )}
      </div>
      <p className="text-xs text-slate-500">
        {plan.months} {t('common.months')} · {plan.devices} {t('common.devices')}
      </p>

      <div className="mt-5 flex items-end gap-1.5">
        <span className="font-display text-4xl font-extrabold tracking-tight text-white">{formatMAD(plan.price_centimes, lang)}</span>
      </div>
      {plan.months > 1 && (
        <p className="mt-1 text-xs text-slate-500">{t('plan.equivalent', { price: formatMAD(perMonth, lang) })}</p>
      )}

      <ul className="mt-6 flex-1 space-y-3">
        {features.map((f) => (
          <li key={f} className="flex items-start gap-2.5 text-sm text-slate-300">
            <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand-500/15 text-brand-400">
              <Icon name="check" size={12} strokeWidth={3} />
            </span>
            <span>{f}</span>
          </li>
        ))}
      </ul>

      <Link to={`/commander/${plan.slug}`} className={`mt-7 ${popular ? 'btn-primary' : 'btn-ghost'} w-full`}>
        {t('plan.choose')} <Icon name="arrow" size={16} />
      </Link>
      <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
        <Icon name="shield" size={12} /> {t('checkout.secureText')}
      </p>
    </div>
  );
}
