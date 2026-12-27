import React from 'react';
import { useI18n, formatMAD } from '../i18n';
import { useStore } from '../store';
import PlanCard from '../components/PlanCard';
import { SectionTitle } from '../components/ui';
import { Icon } from '../components/Icons';

export default function Plans() {
  const { t, tl, lang } = useI18n();
  const { plans } = useStore();
  const baseline = plans.find((p) => p.months === 1)?.price_centimes || 0;
  const sorted = [...plans].sort((a, b) => a.sort_order - b.sort_order);

  return (
    <div className="section pt-14">
      <SectionTitle eyebrow={t('nav.plans')} title={t('home.plansTitle')} subtitle={t('home.plansSubtitle')} />
      <div className="grid gap-5 md:grid-cols-3">
        {sorted.map((p) => <PlanCard key={p.id} plan={p} monthlyBaseline={baseline} />)}
      </div>

      {sorted.length > 0 && (
        <div className="mt-16">
          <h3 className="mb-4 text-center font-display text-xl font-bold text-white">
            {lang === 'ar' ? 'مقارنة العروض' : lang === 'en' ? 'Compare plans' : 'Comparer les forfaits'}
          </h3>
          <div className="table-wrap glass-soft">
            <table className="data">
              <thead>
                <tr>
                  <th>{t('common.plan')}</th>
                  {sorted.map((p) => <th key={p.id} className="text-end">{tl(p.names)}</th>)}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="font-medium text-white">{lang === 'ar' ? 'المدة' : lang === 'en' ? 'Duration' : 'Durée'}</td>
                  {sorted.map((p) => <td key={p.id} className="text-end">{p.months} {t('common.months')}</td>)}
                </tr>
                <tr>
                  <td className="font-medium text-white">{t('common.amount')}</td>
                  {sorted.map((p) => <td key={p.id} className="text-end font-semibold text-white">{formatMAD(p.price_centimes, lang)}</td>)}
                </tr>
                <tr>
                  <td className="font-medium text-white">{t('admin.devices')}</td>
                  {sorted.map((p) => <td key={p.id} className="text-end">{p.devices}</td>)}
                </tr>
                <tr>
                  <td className="font-medium text-white">{lang === 'ar' ? 'التفعيل' : lang === 'en' ? 'Activation' : 'Activation'}</td>
                  {sorted.map((p) => <td key={p.id} className="text-end text-emerald-300">{lang === 'ar' ? 'أقل من 10 دقائق' : lang === 'en' ? 'Under 10 minutes' : 'Moins de 10 minutes'}</td>)}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="mt-12 grid gap-4 sm:grid-cols-3">
        {[
          { icon: 'shield', fr: 'Paiement vérifié manuellement', ar: 'أداء يتم التحقق منه يدوياً', en: 'Manually verified payment' },
          { icon: 'clock', fr: 'Activation en moins de 10 minutes', ar: 'تفعيل في أقل من 10 دقائق', en: 'Activated in under 10 minutes' },
          { icon: 'support', fr: 'Support WhatsApp 7j/7', ar: 'دعم واتساب 7 أيام', en: 'WhatsApp support 7/7' },
        ].map((b) => (
          <div key={b.icon} className="glass-soft flex items-center gap-3 px-4 py-4">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-500/15 text-brand-300"><Icon name={b.icon} size={17} /></span>
            <span className="text-sm text-slate-300">{b[lang]}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
