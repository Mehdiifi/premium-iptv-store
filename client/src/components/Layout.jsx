import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useI18n, LANGS } from '../i18n';
import { useStore, whatsappLink } from '../store';
import { Icon } from './Icons';
import { Logo } from './ui';
import { api } from '../api';

export function LangSwitcher({ className = '' }) {
  const { lang, setLang } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <div className={`relative ${className}`}>
      <button onClick={() => setOpen((v) => !v)} className="btn-ghost btn-sm" aria-haspopup="listbox" aria-expanded={open}>
        <Icon name="globe" size={15} />
        <span className="font-bold">{LANGS.find((l) => l.code === lang)?.short}</span>
        <Icon name="chevron" size={13} className="opacity-60" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <ul className="glass absolute end-0 top-full z-40 mt-2 w-40 overflow-hidden p-1" role="listbox">
            {LANGS.map((l) => (
              <li key={l.code}>
                <button
                  onClick={() => { setLang(l.code); setOpen(false); }}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm transition hover:bg-white/10 ${lang === l.code ? 'text-brand-400' : 'text-slate-300'}`}
                  role="option" aria-selected={lang === l.code}
                >
                  {l.label}
                  {lang === l.code && <Icon name="check" size={14} />}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

export function Navbar() {
  const { t } = useI18n();
  const { settings, user } = useStore();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => { setOpen(false); }, [location.pathname]);

  const links = [
    { to: '/', label: t('nav.home'), end: true },
    { to: '/abonnements', label: t('nav.plans') },
    { to: '/#avantages', label: t('nav.features') },
    { to: '/#faq', label: t('nav.faq') },
  ];

  async function logout() {
    try { await api.post('/auth/logout'); } catch { /* ignore */ }
    window.location.href = '/';
  }

  return (
    <header className={`sticky top-0 z-40 transition-all duration-300 ${scrolled ? 'border-b border-white/10 bg-ink-950/85 backdrop-blur-xl' : 'bg-transparent'}`}>
      <nav className="section flex h-16 items-center justify-between gap-4">
        <Link to="/" className="shrink-0"><Logo settings={settings} /></Link>

        <div className="hidden items-center gap-1 lg:flex">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end}
              className={({ isActive }) => `rounded-lg px-3.5 py-2 text-sm font-medium transition ${isActive && l.to === location.pathname ? 'text-white' : 'text-slate-400 hover:text-white'}`}>
              {l.label}
            </NavLink>
          ))}
        </div>

        <div className="hidden items-center gap-2 lg:flex">
          <LangSwitcher />
          {user && user.role === 'admin' && (
            <Link to="/admin" className="btn-ghost btn-sm"><Icon name="dashboard" size={15} />{t('nav.admin')}</Link>
          )}
          {user ? (
            <>
              <Link to="/compte" className="btn-ghost btn-sm"><Icon name="users" size={15} />{t('nav.account')}</Link>
              <button onClick={logout} className="btn-ghost btn-sm" title={t('nav.logout')}><Icon name="logout" size={15} /></button>
            </>
          ) : (
            <Link to="/connexion" className="btn-ghost btn-sm"><Icon name="lock" size={15} />{t('nav.login')}</Link>
          )}
          <Link to="/abonnements" className="btn-primary btn-sm">{t('nav.order')}</Link>
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          <LangSwitcher />
          <button onClick={() => setOpen((v) => !v)} className="btn-ghost btn-sm" aria-label="menu" aria-expanded={open}>
            <Icon name={open ? 'close' : 'menu'} size={18} />
          </button>
        </div>
      </nav>

      {open && (
        <div className="border-t border-white/10 bg-ink-950/95 px-5 pb-6 pt-3 backdrop-blur-xl lg:hidden">
          <div className="flex flex-col gap-1">
            {links.map((l) => (
              <Link key={l.to} to={l.to} className="rounded-lg px-3 py-3 text-sm font-medium text-slate-300 hover:bg-white/5 hover:text-white">
                {l.label}
              </Link>
            ))}
            <div className="my-2 h-px bg-white/10" />
            {user ? (
              <>
                <Link to="/compte" className="rounded-lg px-3 py-3 text-sm font-medium text-slate-300 hover:bg-white/5">{t('nav.account')}</Link>
                {user.role === 'admin' && <Link to="/admin" className="rounded-lg px-3 py-3 text-sm font-medium text-slate-300 hover:bg-white/5">{t('nav.admin')}</Link>}
                <button onClick={logout} className="rounded-lg px-3 py-3 text-start text-sm font-medium text-slate-300 hover:bg-white/5">{t('nav.logout')}</button>
              </>
            ) : (
              <Link to="/connexion" className="rounded-lg px-3 py-3 text-sm font-medium text-slate-300 hover:bg-white/5">{t('nav.login')}</Link>
            )}
            <Link to="/abonnements" className="btn-primary mt-3">{t('nav.order')}</Link>
          </div>
        </div>
      )}
    </header>
  );
}

export function WhatsAppFab() {
  const { settings } = useStore();
  const { t } = useI18n();
  const number = settings?.whatsapp_number;
  if (!number) return null;
  return (
    <a
      href={whatsappLink(number, t('home.ctaText'))}
      target="_blank" rel="noopener noreferrer"
      className="group fixed bottom-5 end-5 z-40 flex items-center gap-2 rounded-full bg-[#25D366] px-4 py-3 font-semibold text-[#06281a] shadow-[0_10px_40px_-10px_rgba(37,211,102,0.8)] transition hover:scale-105"
      aria-label="WhatsApp"
    >
      <span className="absolute inset-0 -z-10 animate-pulse-glow rounded-full bg-[#25D366]/40 blur-md" />
      <Icon name="whatsapp" size={22} strokeWidth={1.5} />
      <span className="hidden text-sm sm:inline">WhatsApp</span>
    </a>
  );
}

export function Footer() {
  const { t, tl } = useI18n();
  const { settings } = useStore();
  const year = new Date().getFullYear();
  return (
    <footer className="mt-24 border-t border-white/[0.08] bg-ink-900/60">
      <div className="section grid gap-10 py-14 md:grid-cols-4">
        <div className="md:col-span-2">
          <Logo settings={settings} />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-400">{tl(settings?.hero)?.subtitle || settings?.tagline}</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <span className="chip"><Icon name="bank" size={13} /> {t('payment.bank_transfer')}</span>
            <span className="chip"><Icon name="wallet" size={13} /> {t('payment.cash_on_delivery')}</span>
            <span className="chip"><Icon name="shield" size={13} /> {t('checkout.secure')}</span>
          </div>
        </div>
        <div>
          <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">{t('footer.links')}</h4>
          <ul className="space-y-2 text-sm text-slate-400">
            <li><Link to="/" className="hover:text-white">{t('nav.home')}</Link></li>
            <li><Link to="/abonnements" className="hover:text-white">{t('nav.plans')}</Link></li>
            <li><Link to="/compte" className="hover:text-white">{t('nav.account')}</Link></li>
            <li><Link to="/connexion" className="hover:text-white">{t('nav.login')}</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">{t('footer.contact')}</h4>
          <ul className="space-y-2 text-sm text-slate-400">
            {settings?.whatsapp_number && (
              <li><a href={whatsappLink(settings.whatsapp_number)} target="_blank" rel="noopener noreferrer" className="hover:text-white">{settings.whatsapp_number}</a></li>
            )}
            {settings?.support_email && <li><a href={`mailto:${settings.support_email}`} className="hover:text-white">{settings.support_email}</a></li>}
            {settings?.support_hours && <li className="text-slate-500">{settings.support_hours}</li>}
          </ul>
        </div>
      </div>
      <div className="border-t border-white/[0.06]">
        <div className="section flex flex-col gap-2 py-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <p>© {year} {settings?.site_name || 'Premium IPTV'}. {t('footer.rights')}</p>
          <p className="max-w-xl text-slate-600">{settings?.legal_notice}</p>
        </div>
      </div>
    </footer>
  );
}

export default function Layout({ children }) {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1">{children}</main>
      <Footer />
      <WhatsAppFab />
    </div>
  );
}
