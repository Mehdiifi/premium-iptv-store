import React from 'react';
import { useI18n } from '../i18n';

export function Logo({ settings, compact = false }) {
  const name = settings?.site_name || 'Premium IPTV';
  return (
    <span className="flex items-center gap-2.5">
      <span className="relative grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-violet-500 via-fuchsia-500 to-blue-500 shadow-glow">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round">
          <rect x="2" y="6" width="20" height="13" rx="2.5" />
          <path d="M8 2l4 4 4-4" />
        </svg>
      </span>
      {!compact && (
        <span className="font-display text-[17px] font-extrabold tracking-tight text-white">
          {name.split(' ')[0]}<span className="gradient-text">{name.split(' ').slice(1).join(' ') ? ` ${name.split(' ').slice(1).join(' ')}` : ''}</span>
        </span>
      )}
    </span>
  );
}

export function SectionTitle({ eyebrow, title, subtitle, center = true }) {
  return (
    <div className={`${center ? 'mx-auto max-w-2xl text-center' : ''} mb-10`}>
      {eyebrow && <span className="chip mb-4 border-brand-400/30 text-brand-400">{eyebrow}</span>}
      <h2 className="font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl">{title}</h2>
      {subtitle && <p className="mt-3 text-base leading-relaxed text-slate-400">{subtitle}</p>}
    </div>
  );
}

const STATUS_STYLES = {
  pending: 'bg-amber-400/10 text-amber-300 border border-amber-400/20',
  paid: 'bg-sky-400/10 text-sky-300 border border-sky-400/20',
  activated: 'bg-emerald-400/10 text-emerald-300 border border-emerald-400/20',
  expired: 'bg-slate-400/10 text-slate-400 border border-slate-400/20',
  cancelled: 'bg-rose-400/10 text-rose-300 border border-rose-400/20',
};

export function StatusPill({ status }) {
  const { t } = useI18n();
  return <span className={`pill whitespace-nowrap ${STATUS_STYLES[status] || STATUS_STYLES.expired}`}>{t(`status.${status}`)}</span>;
}

export function Alert({ kind = 'error', children, onClose }) {
  if (!children) return null;
  const styles = kind === 'success'
    ? 'border-emerald-400/30 bg-emerald-400/10 text-emerald-200'
    : kind === 'info'
      ? 'border-sky-400/30 bg-sky-400/10 text-sky-200'
      : 'border-rose-400/30 bg-rose-400/10 text-rose-200';
  return (
    <div className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${styles}`} role="alert">
      <span>{children}</span>
      {onClose && <button onClick={onClose} className="opacity-70 hover:opacity-100" aria-label="close"><Icon name="close" size={16} /></button>}
    </div>
  );
}

import { Icon } from './Icons';

export function Spinner({ label }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm text-slate-400">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/20 border-t-brand-400" />
      {label}
    </span>
  );
}

export function Modal({ open, title, onClose, children, footer }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-6" role="dialog" aria-modal="true">
      <div className="glass w-full max-w-lg animate-fade-up rounded-t-3xl p-6 sm:rounded-2xl">
        <div className="mb-5 flex items-start justify-between gap-4">
          <h3 className="font-display text-lg font-bold text-white">{title}</h3>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white" aria-label="close">
            <Icon name="close" size={18} />
          </button>
        </div>
        <div className="space-y-4">{children}</div>
        {footer && <div className="mt-6 flex justify-end gap-3">{footer}</div>}
      </div>
    </div>
  );
}

export function Stars({ count = 5 }) {
  return (
    <span className="flex gap-0.5 text-amber-300">
      {Array.from({ length: 5 }).map((_, i) => (
        <svg key={i} width="14" height="14" viewBox="0 0 24 24" fill={i < count ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.5">
          <path d="M12 3l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.8 6.2 20.9l1.1-6.5L2.6 9.8l6.5-.9z" />
        </svg>
      ))}
    </span>
  );
}
