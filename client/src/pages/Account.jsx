import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useI18n, formatMAD, formatDate } from '../i18n';
import { useStore, whatsappLink } from '../store';
import { api } from '../api';
import { Icon } from '../components/Icons';
import { Alert, Spinner, StatusPill } from '../components/ui';

function SubscriptionCard({ sub, onRenew, busy }) {
  const { t, tl, lang } = useI18n();
  const total = Math.max(1, Math.round((new Date(sub.ends_at) - new Date(sub.starts_at)) / 86400000));
  const pct = Math.min(100, Math.max(0, Math.round((sub.days_left / total) * 100)));
  const active = sub.status === 'active';
  return (
    <div className={`glass p-5 ${active ? '' : 'opacity-80'}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-display text-lg font-bold text-white">{tl(sub.plan.names)}</p>
          <p className="text-xs text-slate-500">{sub.plan.months} {t('common.months')} · {sub.devices} {t('common.devices')}</p>
        </div>
        <StatusPill status={sub.status === 'active' ? 'activated' : 'expired'} />
      </div>
      <div className="mt-4">
        <div className="flex justify-between text-xs text-slate-400">
          <span>{t('account.startedOn')} {formatDate(sub.starts_at, lang)}</span>
          <span>{t('account.endsOn')} {formatDate(sub.ends_at, lang)}</span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
          <div className={`h-full rounded-full ${active ? 'bg-gradient-to-r from-violet-500 to-blue-500' : 'bg-slate-600'}`} style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-2 text-xs text-slate-500">
          {active ? t('account.daysLeft', { days: sub.days_left }) : t('account.expiredNote')}
        </p>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button className="btn-primary btn-sm" onClick={() => onRenew(sub.order_id)} disabled={busy}>
          {busy ? t('account.renewing') : t('account.renew')}
        </button>
        <a className="btn-ghost btn-sm" href={`/api/orders/${sub.order_id}/invoice`}><Icon name="download" size={13} /> {t('account.invoice')}</a>
      </div>
    </div>
  );
}

export default function Account() {
  const { t, tl, lang } = useI18n();
  const { user, setUser, settings } = useStore();
  const navigate = useNavigate();
  const [tab, setTab] = useState('subs');
  const [subs, setSubs] = useState(null);
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [renewing, setRenewing] = useState('');
  const [profile, setProfile] = useState({ full_name: user?.full_name || '', whatsapp: user?.whatsapp || '' });
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    Promise.all([api.get('/me/subscriptions'), api.get('/me/orders')])
      .then(([s, o]) => { setSubs(s.subscriptions); setOrders(o.orders); })
      .catch((err) => setError(err.message));
  }, []);

  useEffect(() => {
    if (user) setProfile({ full_name: user.full_name || '', whatsapp: user.whatsapp || '' });
  }, [user]);

  async function renew(orderId) {
    setRenewing(orderId); setError('');
    try {
      const data = await api.post(`/me/orders/${orderId}/renew`);
      navigate(`/commande/${data.order.id}?token=${encodeURIComponent(data.token)}`);
    } catch (err) {
      setError(err.message);
    } finally { setRenewing(''); }
  }

  async function saveProfile(e) {
    e.preventDefault();
    setSavingProfile(true); setNotice(''); setError('');
    try {
      const data = await api.patch('/me/profile', profile);
      setUser(data.user);
      setNotice(t('account.profileSaved'));
    } catch (err) {
      setError(err.message);
    } finally { setSavingProfile(false); }
  }

  const tabs = [
    { id: 'subs', label: t('account.subs'), icon: 'tv' },
    { id: 'orders', label: t('account.orders'), icon: 'orders' },
    { id: 'profile', label: t('account.profile'), icon: 'users' },
    { id: 'support', label: t('account.support'), icon: 'support' },
  ];

  return (
    <div className="section py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-white">{t('account.title')}</h1>
          <p className="mt-1 text-sm text-slate-400">{t('account.subtitle')}</p>
        </div>
        <p className="text-sm text-slate-400">{user?.full_name} · <span dir="ltr">{user?.email}</span></p>
      </div>

      <div className="no-scrollbar mt-8 flex gap-1 overflow-x-auto rounded-xl border border-white/10 bg-white/[0.03] p-1">
        {tabs.map((tb) => (
          <button key={tb.id} onClick={() => setTab(tb.id)}
            className={`flex shrink-0 items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition ${tab === tb.id ? 'bg-gradient-to-r from-violet-600/80 to-blue-600/70 text-white' : 'text-slate-400 hover:text-white'}`}>
            <Icon name={tb.icon} size={15} /> {tb.label}
          </button>
        ))}
      </div>

      {error && <div className="mt-5"><Alert kind="error" onClose={() => setError('')}>{error}</Alert></div>}
      {notice && <div className="mt-5"><Alert kind="success" onClose={() => setNotice('')}>{notice}</Alert></div>}

      <div className="mt-6">
        {tab === 'subs' && (
          !subs ? <Spinner label={t('common.loading')} /> : subs.length === 0 ? (
            <div className="glass p-10 text-center">
              <p className="text-slate-400">{t('account.noSubs')}</p>
              <Link to="/abonnements" className="btn-primary mt-5">{t('nav.plans')}</Link>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {subs.map((s) => <SubscriptionCard key={s.id} sub={s} onRenew={renew} busy={renewing === s.order_id} />)}
            </div>
          )
        )}

        {tab === 'orders' && (
          !orders ? <Spinner label={t('common.loading')} /> : orders.length === 0 ? (
            <div className="glass p-10 text-center text-slate-400">{t('account.noOrders')}</div>
          ) : (
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>{t('account.orderId')}</th><th>{t('common.date')}</th><th>{t('common.plan')}</th>
                    <th>{t('common.total')}</th><th>{t('account.paymentStatus')}</th><th>{t('common.actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((o) => (
                    <tr key={o.id}>
                      <td className="font-mono text-xs text-white" dir="ltr">{o.id}</td>
                      <td>{formatDate(o.created_at, lang)}</td>
                      <td>{o.plan.name?.[lang] || o.plan.name?.fr}</td>
                      <td className="font-semibold text-white">{formatMAD(o.total_centimes, lang)}</td>
                      <td><StatusPill status={o.status} /></td>
                      <td>
                        <div className="flex gap-2">
                          <a className="btn-ghost btn-sm" href={`/api/orders/${o.id}/invoice`} title={t('account.invoice')}><Icon name="download" size={13} /></a>
                          <Link className="btn-ghost btn-sm" to={`/commande/${o.id}`}>{t('common.confirm')}</Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}

        {tab === 'profile' && (
          <form onSubmit={saveProfile} className="glass max-w-lg space-y-4 p-6">
            <div>
              <label className="label">{t('common.name')}</label>
              <input className="input" value={profile.full_name} onChange={(e) => setProfile({ ...profile, full_name: e.target.value })} required minLength={2} />
            </div>
            <div>
              <label className="label">{t('common.whatsapp')}</label>
              <input className="input" value={profile.whatsapp} onChange={(e) => setProfile({ ...profile, whatsapp: e.target.value })} dir="ltr" />
            </div>
            <div>
              <label className="label">{t('auth.email')}</label>
              <input className="input opacity-60" value={user?.email || ''} disabled dir="ltr" />
            </div>
            <button className="btn-primary" disabled={savingProfile}>{savingProfile ? t('common.saving') : t('account.saveProfile')}</button>
          </form>
        )}

        {tab === 'support' && (
          <div className="glass max-w-lg p-6">
            <h3 className="font-display text-lg font-bold text-white">{t('account.support')}</h3>
            <p className="mt-1.5 text-sm text-slate-400">{t('account.supportText')}</p>
            {settings?.support_hours && <p className="mt-1 text-xs text-slate-500">{settings.support_hours}</p>}
            <a href={whatsappLink(settings?.whatsapp_number, `Bonjour, je suis ${user?.full_name} (${user?.email}).`)} target="_blank" rel="noopener noreferrer" className="btn-primary mt-5">
              <Icon name="whatsapp" size={17} /> {t('account.contactSupport')}
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
