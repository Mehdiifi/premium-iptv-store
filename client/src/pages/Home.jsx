import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../i18n';
import { useStore, whatsappLink } from '../store';
import PlanCard from '../components/PlanCard';
import { Icon } from '../components/Icons';
import { SectionTitle, Stars } from '../components/ui';

const ICON_MAP = { quality: 'sparkles', channels: 'channels', vod: 'vod', devices: 'devices', support: 'support', uptime: 'uptime' };

function Hero({ settings, plans }) {
  const { t, tl } = useI18n();
  const hero = tl(settings?.hero) || {};
  const cheapest = plans.reduce((min, p) => (!min || p.price_centimes < min.price_centimes ? p : min), null);
  return (
    <section className="relative overflow-hidden pt-14 sm:pt-20">
      <div className="pointer-events-none absolute inset-0 grid-bg" />
      <div className="section relative grid items-center gap-14 lg:grid-cols-[1.05fr_0.95fr]">
        <div className="animate-fade-up">
          <span className="chip border-brand-400/30 bg-brand-500/10 text-brand-300">
            <span className="relative flex h-1.5 w-1.5"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-400 opacity-75" /><span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-brand-400" /></span>
            {t('hero.badge')}
          </span>
          <h1 className="mt-5 font-display text-4xl font-extrabold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-6xl">
            <span className="gradient-text">{hero.title || 'Découvrez une nouvelle expérience TV'}</span>
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-400 sm:text-lg">
            {hero.subtitle}
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link to="/abonnements" className="btn-primary px-6 py-3.5 text-base">
              {t('hero.cta1')} <Icon name="arrow" size={18} />
            </Link>
            <Link to={cheapest ? `/commander/${cheapest.slug}` : '/abonnements'} className="btn-ghost px-6 py-3.5 text-base">
              {t('hero.cta2')}
            </Link>
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-400">
            {['hero.trust1', 'hero.trust2', 'hero.trust3'].map((k) => (
              <span key={k} className="flex items-center gap-1.5"><Icon name="check" size={14} className="text-emerald-400" />{t(k)}</span>
            ))}
          </div>
        </div>

        <div className="relative mt-6 animate-fade-up [animation-delay:120ms] sm:mb-4">
          <div className="absolute -inset-6 -z-10 animate-pulse-glow rounded-[2rem] bg-gradient-to-tr from-violet-600/30 via-fuchsia-500/10 to-blue-600/30 blur-2xl" />
          <div className="glass relative p-3">
            <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-violet-700/40 via-ink-900 to-blue-700/30">
              <div className="absolute inset-0 grid-bg opacity-60" />
              <div className="relative flex aspect-video flex-col justify-between p-4">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 rounded-full bg-red-500/90 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" /> Live
                  </span>
                  <span className="rounded-md bg-black/50 px-2 py-0.5 text-[10px] font-semibold text-white/90">4K UHD</span>
                </div>
                <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-white/15 backdrop-blur">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="white"><path d="M8 5v14l11-7z" /></svg>
                </div>
                <div>
                  <div className="h-1 w-full overflow-hidden rounded-full bg-white/20">
                    <div className="h-full w-2/3 rounded-full bg-gradient-to-r from-violet-400 to-blue-400" />
                  </div>
                  <div className="mt-2 flex justify-between text-[10px] font-medium text-white/70">
                    <span>CANAL+ SPORT</span><span>68:24</span>
                  </div>
                </div>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-4 gap-2">
              {['beIN', 'Netflix', 'OSN', 'Prime'].map((c) => (
                <div key={c} className="rounded-lg border border-white/10 bg-white/[0.04] py-2 text-center text-[10px] font-semibold text-slate-300">{c}</div>
              ))}
            </div>
          </div>
          <div className="glass absolute -top-8 -start-8 z-10 hidden animate-float items-center gap-2.5 px-3.5 py-2.5 sm:flex">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-emerald-400/15 text-emerald-300"><Icon name="clock" size={16} /></span>
            <div><p className="text-[10px] uppercase tracking-wide text-slate-500">Activation</p><p className="text-xs font-bold text-white">&lt; 10 min</p></div>
          </div>
          <div className="glass absolute -bottom-8 -end-6 z-10 hidden animate-float items-center gap-2.5 px-3.5 py-2.5 [animation-delay:1.5s] sm:flex">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-500/20 text-brand-300"><Icon name="devices" size={16} /></span>
            <div><p className="text-[10px] uppercase tracking-wide text-slate-500">{plans[0]?.devices || 3} {t('common.devices')}</p><p className="text-xs font-bold text-white">Smart TV · Phone</p></div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Faq({ items }) {
  const { lang } = useI18n();
  const [open, setOpen] = useState(0);
  if (!items?.length) return null;
  return (
    <div className="mx-auto max-w-3xl divide-y divide-white/[0.07] overflow-hidden rounded-2xl border border-white/10 bg-white/[0.025]">
      {items.map((item, i) => {
        const q = item.q?.[lang] || item.q?.fr;
        const a = item.a?.[lang] || item.a?.fr;
        return (
          <div key={i}>
            <button onClick={() => setOpen(open === i ? -1 : i)} className="flex w-full items-center justify-between gap-4 px-5 py-4 text-start">
              <span className="text-sm font-semibold text-white">{q}</span>
              <Icon name="chevron" size={16} className={`shrink-0 text-slate-400 transition ${open === i ? 'rotate-180' : ''}`} />
            </button>
            {open === i && <p className="px-5 pb-5 text-sm leading-relaxed text-slate-400">{a}</p>}
          </div>
        );
      })}
    </div>
  );
}

export default function Home() {
  const { t, tl, lang } = useI18n();
  const { settings, plans } = useStore();
  const baseline = plans.find((p) => p.months === 1)?.price_centimes || 0;
  const sorted = [...plans].sort((a, b) => a.sort_order - b.sort_order);

  return (
    <div>
      <Hero settings={settings} plans={sorted} />

      <section className="section mt-16">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { v: '15 000+', l: lang === 'ar' ? 'قناة' : lang === 'en' ? 'channels' : 'chaînes' },
            { v: '4K / FHD', l: lang === 'ar' ? 'الجودة' : lang === 'en' ? 'quality' : 'qualité' },
            { v: '99,9 %', l: lang === 'ar' ? 'استقرار' : lang === 'en' ? 'uptime' : 'stabilité' },
            { v: '7j/7', l: lang === 'ar' ? 'دعم' : lang === 'en' ? 'support' : 'support' },
          ].map((s) => (
            <div key={s.l} className="glass-soft px-4 py-4 text-center">
              <p dir="ltr" className="font-display text-2xl font-extrabold text-white">{s.v}</p>
              <p className="mt-0.5 text-xs uppercase tracking-wide text-slate-500">{s.l}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="abonnements" className="section mt-24">
        <SectionTitle title={t('home.plansTitle')} subtitle={t('home.plansSubtitle')} />
        <div className="grid gap-5 md:grid-cols-3">
          {sorted.map((p) => <PlanCard key={p.id} plan={p} monthlyBaseline={baseline} />)}
        </div>
        <div className="mt-8 text-center">
          <Link to="/abonnements" className="btn-ghost">{t('home.viewAll')} <Icon name="arrow" size={16} /></Link>
        </div>
      </section>

      <section id="avantages" className="section mt-24">
        <SectionTitle title={t('home.featuresTitle')} subtitle={t('home.featuresSubtitle')} />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(settings?.features || []).map((f, i) => (
            <div key={i} className="glass-soft card-hover p-6">
              <span className="mb-4 grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-violet-500/25 to-blue-500/20 text-brand-300">
                <Icon name={ICON_MAP[f.icon] || 'sparkles'} size={20} />
              </span>
              <h3 className="text-base font-bold text-white">{tl(f)}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
                {tl(f.desc) || (lang === 'ar' ? 'تجربة سلسة على كل الأجهزة.' : lang === 'en' ? 'A smooth experience on every device.' : 'Une expérience fluide sur tous vos appareils.')}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="section mt-24">
        <SectionTitle title={t('home.devicesTitle')} subtitle={t('home.devicesSubtitle')} />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {(settings?.devices || []).map((d, i) => (
            <div key={i} className="glass-soft card-hover flex flex-col items-center gap-3 px-4 py-7 text-center">
              <span className="grid h-12 w-12 place-items-center rounded-xl bg-white/[0.05] text-brand-300">
                <Icon name={d.icon} size={22} />
              </span>
              <span className="text-sm font-semibold text-slate-200">{tl(d)}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="section mt-24">
        <SectionTitle title={t('home.stepsTitle')} subtitle={t('home.stepsSubtitle')} />
        <div className="grid gap-4 md:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="glass-soft relative overflow-hidden p-6">
              <span className="absolute -end-2 -top-4 font-display text-7xl font-extrabold text-white/[0.05]">{n}</span>
              <span className="mb-4 grid h-10 w-10 place-items-center rounded-full bg-brand-500/20 text-sm font-bold text-brand-300">{n}</span>
              <h3 className="text-base font-bold text-white">{t(`home.step${n}Title`)}</h3>
              <p className="mt-1.5 text-sm text-slate-400">{t(`home.step${n}Text`)}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="section mt-24">
        <SectionTitle title={t('home.testimonialsTitle')} subtitle={t('home.testimonialsSubtitle')} />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {(settings?.testimonials || []).map((r, i) => (
            <div key={i} className="glass-soft p-5">
              <Stars count={r.rating || 5} />
              <p className="mt-3 text-sm leading-relaxed text-slate-300">“{r.text?.[lang] || r.text?.fr}”</p>
              <div className="mt-4 flex items-center gap-2.5">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-violet-500 to-blue-500 text-xs font-bold text-white">
                  {(r.name || '?').charAt(0)}
                </span>
                <div>
                  <p className="text-xs font-semibold text-white">{r.name}</p>
                  <p className="text-[11px] text-slate-500">{r.city}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section id="faq" className="section mt-24">
        <SectionTitle title={t('home.faqTitle')} subtitle={t('home.faqSubtitle')} />
        <Faq items={settings?.faq || []} />
        <p className="mt-6 text-center text-sm text-slate-500">
          {t('faq.more')}{' '}
          <a href={whatsappLink(settings?.whatsapp_number, 'Bonjour, j’ai une question.')} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand-400 hover:underline">WhatsApp</a>
        </p>
      </section>

      <section className="section mt-24">
        <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-violet-600/25 via-ink-900 to-blue-600/20 p-8 sm:p-12">
          <div className="absolute inset-0 grid-bg opacity-40" />
          <div className="relative flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div>
              <h2 className="font-display text-2xl font-extrabold text-white sm:text-3xl">{t('home.ctaTitle')}</h2>
              <p className="mt-2 max-w-xl text-sm text-slate-300">{t('home.ctaText')}</p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Link to="/abonnements" className="btn-primary px-6">{t('home.ctaButton')} <Icon name="arrow" size={16} /></Link>
              <a href={whatsappLink(settings?.whatsapp_number, 'Bonjour, je veux commander un abonnement.')} target="_blank" rel="noopener noreferrer" className="btn-ghost px-6">
                <Icon name="whatsapp" size={16} /> WhatsApp
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
