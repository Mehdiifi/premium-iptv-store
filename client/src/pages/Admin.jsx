import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useI18n, formatMAD, formatDate } from '../i18n';
import { useStore } from '../store';
import { api } from '../api';
import { Icon } from '../components/Icons';
import { Alert, Logo, Modal, Spinner, StatusPill } from '../components/ui';
import { LangSwitcher } from '../components/Layout';

function Field({ label, children, hint }) {
  return (
    <div>
      <label className="label">{label}</label>
      {children}
      {hint && <p className="mt-1 text-[11px] text-slate-500">{hint}</p>}
    </div>
  );
}

function Toggle({ checked, onChange, label }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2.5">
      <span className="text-sm text-slate-300">{label}</span>
      <span className={`relative h-5 w-9 rounded-full transition ${checked ? 'bg-brand-500' : 'bg-white/15'}`}>
        <input type="checkbox" className="sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${checked ? 'start-[18px]' : 'start-0.5'}`} />
      </span>
    </label>
  );
}

function StatCard({ label, value, sub, icon, accent = 'brand' }) {
  return (
    <div className="glass-soft p-4">
      <div className="flex items-start justify-between">
        <p className="text-[11px] uppercase tracking-wider text-slate-500">{label}</p>
        <span className={`grid h-8 w-8 place-items-center rounded-lg ${accent === 'emerald' ? 'bg-emerald-400/15 text-emerald-300' : accent === 'amber' ? 'bg-amber-400/15 text-amber-300' : 'bg-brand-500/15 text-brand-300'}`}>
          <Icon name={icon} size={15} />
        </span>
      </div>
      <p className="mt-2 font-display text-2xl font-extrabold text-white">{value}</p>
      {sub && <p className="text-[11px] text-slate-500">{sub}</p>}
    </div>
  );
}

function Overview({ onOpenOrders }) {
  const { t, lang } = useI18n();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { api.get('/admin/stats').then(setData).catch((e) => setError(e.message)); }, []);
  if (error) return <Alert kind="error">{error}</Alert>;
  if (!data) return <Spinner label={t('common.loading')} />;
  const max = Math.max(1, ...data.revenue_by_month.map((r) => r.total_centimes));
  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard label={t('admin.totalSales')} value={data.totals.total_sales} sub={`${data.totals.orders} ${t('admin.orderCount').toLowerCase()}`} icon="wallet" />
        <StatCard label={t('admin.monthRevenue')} value={data.totals.month_revenue} icon="sparkles" />
        <StatCard label={t('admin.pendingOrders')} value={data.totals.pending} icon="clock" accent="amber" />
        <StatCard label={t('admin.activeSubs')} value={data.totals.active_subscriptions} icon="tv" accent="emerald" />
        <StatCard label={t('admin.expiredSubs')} value={data.totals.expired_subscriptions} icon="orders" />
        <StatCard label={t('admin.totalCustomers')} value={data.totals.customers} icon="users" />
      </div>

      <div className="glass p-5">
        <h3 className="mb-4 text-sm font-bold text-white">{t('admin.revenue')}</h3>
        <div className="flex h-40 items-end gap-3">
          {data.revenue_by_month.length === 0 && <p className="text-sm text-slate-500">{t('admin.noData')}</p>}
          {data.revenue_by_month.map((r) => (
            <div key={r.month} className="flex flex-1 flex-col items-center gap-2">
              <span className="text-[10px] text-slate-400">{Math.round(r.total_centimes / 100)}</span>
              <div className="w-full overflow-hidden rounded-t-md bg-gradient-to-t from-violet-600/70 to-blue-500/70" style={{ height: `${Math.max(4, (r.total_centimes / max) * 120)}px` }} />
              <span className="text-[10px] text-slate-500">{r.month.slice(5)}/{r.month.slice(2, 4)}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="glass overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3">
          <h3 className="text-sm font-bold text-white">{t('admin.recentOrders')}</h3>
          <button onClick={onOpenOrders} className="text-xs font-semibold text-brand-400 hover:underline">{t('admin.orders')} →</button>
        </div>
        <div className="table-wrap border-0">
          <table className="data">
            <thead><tr><th>N°</th><th>{t('common.customer')}</th><th>{t('common.plan')}</th><th>{t('common.total')}</th><th>{t('common.status')}</th><th>{t('common.date')}</th></tr></thead>
            <tbody>
              {data.recent_orders.map((o) => (
                <tr key={o.id}>
                  <td className="whitespace-nowrap font-mono text-xs text-white" dir="ltr">{o.id}</td>
                  <td>{o.customer.name}</td>
                  <td>{o.plan.name?.[lang] || o.plan.name?.fr}</td>
                  <td className="whitespace-nowrap font-semibold text-white">{o.total}</td>
                  <td><StatusPill status={o.status} /></td>
                  <td className="text-xs">{formatDate(o.created_at, lang)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function Orders({ initialFilter = 'all' }) {
  const { t, lang } = useI18n();
  const [status, setStatus] = useState(initialFilter);
  const [q, setQ] = useState('');
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState('');
  const [modal, setModal] = useState(null);
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (status !== 'all') params.set('status', status);
      if (q.trim()) params.set('q', q.trim());
      const data = await api.get(`/admin/orders?${params.toString()}`);
      setOrders(data.orders);
    } catch (err) { setError(err.message); }
  }, [status, q]);

  useEffect(() => { load(); }, [load]);

  async function apply(action) {
    setBusy(true); setError('');
    try {
      await api.patch(`/admin/orders/${modal.order.id}`, {
        status: action,
        payment_reference: action === 'paid' ? reference : undefined,
        admin_note: note || undefined,
      });
      setModal(null); setReference(''); setNote('');
      await load();
    } catch (err) {
      setError(err.message);
    } finally { setBusy(false); }
  }

  const filters = ['all', 'pending', 'paid', 'activated', 'expired', 'cancelled'];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="no-scrollbar flex gap-1 overflow-x-auto rounded-xl border border-white/10 bg-white/[0.03] p-1">
          {filters.map((f) => (
            <button key={f} onClick={() => setStatus(f)}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${status === f ? 'bg-brand-500/25 text-white' : 'text-slate-400 hover:text-white'}`}>
              {f === 'all' ? t('common.all') : t(`status.${f}`)}
            </button>
          ))}
        </div>
        <div className="relative">
          <Icon name="search" size={15} className="absolute start-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input className="input ps-9 py-2 text-sm" placeholder={t('admin.searchPlaceholder')} value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>

      {error && <Alert kind="error" onClose={() => setError('')}>{error}</Alert>}
      {!orders ? <Spinner label={t('common.loading')} /> : (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr><th>N°</th><th>{t('common.customer')}</th><th>{t('common.plan')}</th><th>{t('common.total')}</th><th>{t('account.paymentStatus')}</th><th>{t('common.status')}</th><th>{t('common.date')}</th><th>{t('common.actions')}</th></tr>
            </thead>
            <tbody>
              {orders.length === 0 && <tr><td colSpan={8} className="py-8 text-center text-slate-500">{t('admin.noData')}</td></tr>}
              {orders.map((o) => (
                <tr key={o.id}>
                  <td className="whitespace-nowrap font-mono text-xs text-white" dir="ltr">{o.id}</td>
                  <td>
                    <p className="text-sm text-white">{o.customer.name}</p>
                    <p className="text-[11px] text-slate-500" dir="ltr">{o.customer.email}</p>
                  </td>
                  <td className="text-xs">{o.plan.name?.[lang] || o.plan.name?.fr}</td>
                  <td className="whitespace-nowrap font-semibold text-white">{o.total}</td>
                  <td className="text-xs">{t(`payment.${o.payment_method}`)}</td>
                  <td><StatusPill status={o.status} /></td>
                  <td className="text-xs">{formatDate(o.created_at, lang)}</td>
                  <td>
                    <div className="flex flex-wrap gap-1.5">
                      {o.status === 'pending' && (
                        <button className="btn-primary btn-sm" onClick={() => { setModal({ order: o, action: 'paid' }); setReference(''); setNote(''); }}>
                          {t('admin.confirmPayment')}
                        </button>
                      )}
                      {o.status === 'paid' && (
                        <button className="btn-primary btn-sm" onClick={() => { setModal({ order: o, action: 'activated' }); setNote(''); }}>
                          {t('admin.activate')}
                        </button>
                      )}
                      {o.status === 'activated' && (
                        <button className="btn-ghost btn-sm" onClick={() => { setModal({ order: o, action: 'expired' }); setNote(''); }}>
                          {t('admin.markExpired')}
                        </button>
                      )}
                      {(o.status === 'pending' || o.status === 'paid') && (
                        <button className="btn-ghost btn-sm text-rose-300" onClick={() => { setModal({ order: o, action: 'cancelled' }); setNote(''); }}>
                          {t('admin.cancelOrder')}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={!!modal} title={modal ? `${modal.order.id}` : ''} onClose={() => setModal(null)}
        footer={<>
          <button className="btn-ghost" onClick={() => setModal(null)}>{t('common.cancel')}</button>
          <button className="btn-primary" disabled={busy || (modal?.action === 'paid' && reference.trim().length < 3)} onClick={() => apply(modal.action)}>
            {busy ? t('common.saving') : t('common.confirm')}
          </button>
        </>}>
        {modal && (
          <>
            <p className="text-sm text-slate-400">
              {t('common.customer')}: <span className="text-white">{modal.order.customer.name}</span> · {modal.order.total}
            </p>
            {modal.action === 'paid' && (
              <Field label={t('admin.reference')} hint={t('checkout.bankDesc')}>
                <input className="input" value={reference} onChange={(e) => setReference(e.target.value)} placeholder={t('admin.referencePlaceholder')} dir="ltr" />
              </Field>
            )}
            {modal.action === 'activated' && (
              <p className="rounded-lg bg-emerald-400/10 px-3 py-2 text-xs text-emerald-200">
                {modal.order.plan.months} {t('common.months')} · {modal.order.plan.devices} {t('common.devices')}
              </p>
            )}
            <Field label={t('admin.note')}>
              <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('admin.notePlaceholder')} />
            </Field>
          </>
        )}
      </Modal>
    </div>
  );
}

function Subscriptions() {
  const { t, lang } = useI18n();
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { api.get('/admin/subscriptions').then((d) => setRows(d.subscriptions)).catch((e) => setError(e.message)); }, []);
  if (error) return <Alert kind="error">{error}</Alert>;
  if (!rows) return <Spinner label={t('common.loading')} />;
  return (
    <div className="table-wrap">
      <table className="data">
        <thead><tr><th>{t('common.customer')}</th><th>{t('common.plan')}</th><th>{t('admin.startsAt')}</th><th>{t('admin.endsAt')}</th><th>{t('admin.devices')}</th><th>{t('common.status')}</th></tr></thead>
        <tbody>
          {rows.length === 0 && <tr><td colSpan={6} className="py-8 text-center text-slate-500">{t('admin.noData')}</td></tr>}
          {rows.map((s) => (
            <tr key={s.id}>
              <td><p className="text-sm text-white">{s.full_name}</p><p className="text-[11px] text-slate-500" dir="ltr">{s.email}</p></td>
              <td className="font-mono text-xs" dir="ltr">{s.order_id}</td>
              <td className="text-xs">{formatDate(s.starts_at, lang)}</td>
              <td className="text-xs">{formatDate(s.ends_at, lang)}</td>
              <td>{s.devices}</td>
              <td><StatusPill status={s.status === 'active' ? 'activated' : 'expired'} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Customers() {
  const { t, lang } = useI18n();
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { api.get('/admin/customers').then((d) => setRows(d.customers)).catch((e) => setError(e.message)); }, []);
  if (error) return <Alert kind="error">{error}</Alert>;
  if (!rows) return <Spinner label={t('common.loading')} />;
  return (
    <div className="table-wrap">
      <table className="data">
        <thead><tr><th>{t('common.customer')}</th><th>{t('common.whatsapp')}</th><th>{t('admin.orderCount')}</th><th>{t('admin.activeSubs')}</th><th>{t('admin.spent')}</th><th>{t('admin.customerSince')}</th></tr></thead>
        <tbody>
          {rows.map((c) => (
            <tr key={c.id}>
              <td><p className="text-sm text-white">{c.full_name}</p><p className="text-[11px] text-slate-500" dir="ltr">{c.email}</p></td>
              <td className="text-xs" dir="ltr">{c.whatsapp}</td>
              <td>{c.orders_count}</td>
              <td>{c.active_subs}</td>
              <td className="font-semibold text-white">{c.spent}</td>
              <td className="text-xs">{formatDate(c.created_at, lang)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PlansAdmin() {
  const { t, tl, lang } = useI18n();
  const [plans, setPlans] = useState(null);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const data = await api.get('/admin/plans');
    setPlans(data.plans);
  }, []);
  useEffect(() => { load().catch((e) => setError(e.message)); }, [load]);

  function blank() {
    return { slug: '', names: { fr: '', ar: '', en: '' }, months: 1, price_mad: 99, devices: 1,
      features: { fr: '', ar: '', en: '' }, is_popular: false, is_active: true, sort_order: 1 };
  }

  function openEdit(plan) {
    setEditing({
      id: plan.id, slug: plan.slug, names: { ...plan.names }, months: plan.months,
      price_mad: plan.price_centimes / 100, devices: plan.devices,
      features: {
        fr: (plan.features?.fr || []).join('\n'),
        ar: (plan.features?.ar || []).join('\n'),
        en: (plan.features?.en || []).join('\n'),
      },
      is_popular: plan.is_popular, is_active: plan.is_active, sort_order: plan.sort_order,
    });
  }

  async function save() {
    setBusy(true); setError('');
    const payload = {
      name_fr: editing.names.fr, name_ar: editing.names.ar, name_en: editing.names.en,
      months: Number(editing.months), price_centimes: Math.round(Number(editing.price_mad) * 100),
      devices: Number(editing.devices),
      features: {
        fr: editing.features.fr.split('\n').map((s) => s.trim()).filter(Boolean),
        ar: editing.features.ar.split('\n').map((s) => s.trim()).filter(Boolean),
        en: editing.features.en.split('\n').map((s) => s.trim()).filter(Boolean),
      },
      is_popular: editing.is_popular, is_active: editing.is_active, sort_order: Number(editing.sort_order),
    };
    try {
      if (editing.id) await api.patch(`/admin/plans/${editing.id}`, payload);
      else await api.post('/admin/plans', { ...payload, slug: editing.slug });
      setEditing(null);
      await load();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  if (!plans) return <Spinner label={t('common.loading')} />;
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-slate-500">{t('admin.plansHint')}</p>
        <button className="btn-primary btn-sm shrink-0" onClick={() => setEditing(blank())}><Icon name="plus" size={14} /> {t('admin.newPlan')}</button>
      </div>
      {error && <Alert kind="error" onClose={() => setError('')}>{error}</Alert>}
      <div className="grid gap-3 md:grid-cols-3">
        {plans.map((p) => (
          <div key={p.id} className={`glass-soft p-4 ${p.is_active ? '' : 'opacity-50'}`}>
            <div className="flex items-start justify-between">
              <div>
                <p className="font-bold text-white">{tl(p.names)}</p>
                <p className="text-[11px] text-slate-500">{p.months} {t('common.months')} · {p.devices} {t('common.devices')}</p>
              </div>
              {p.is_popular && <span className="pill bg-brand-500/20 text-brand-300">{t('plan.popular')}</span>}
            </div>
            <p className="mt-3 font-display text-2xl font-extrabold text-white">{formatMAD(p.price_centimes, lang)}</p>
            <button className="btn-ghost btn-sm mt-3 w-full" onClick={() => openEdit(p)}><Icon name="edit" size={13} /> {t('common.edit')}</button>
          </div>
        ))}
      </div>

      <Modal open={!!editing} title={editing?.id ? t('admin.editPlan') : t('admin.newPlan')} onClose={() => setEditing(null)}
        footer={<><button className="btn-ghost" onClick={() => setEditing(null)}>{t('common.cancel')}</button>
          <button className="btn-primary" disabled={busy} onClick={save}>{busy ? t('common.saving') : t('common.save')}</button></>}>
        {editing && (
          <div className="max-h-[65vh] space-y-3 overflow-y-auto pe-1">
            {!editing.id && (
              <Field label="Slug"><input className="input" dir="ltr" value={editing.slug} onChange={(e) => setEditing({ ...editing, slug: e.target.value })} placeholder="3-mois" /></Field>
            )}
            <div className="grid grid-cols-3 gap-2">
              {['fr', 'ar', 'en'].map((l) => (
                <Field key={l} label={`Nom ${l.toUpperCase()}`}>
                  <input className="input" value={editing.names[l]} onChange={(e) => setEditing({ ...editing, names: { ...editing.names, [l]: e.target.value } })} />
                </Field>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-2">
              <Field label={t('admin.duration')}><input type="number" min="1" className="input" value={editing.months} onChange={(e) => setEditing({ ...editing, months: e.target.value })} /></Field>
              <Field label={t('admin.price')}><input type="number" min="0" step="1" className="input" value={editing.price_mad} onChange={(e) => setEditing({ ...editing, price_mad: e.target.value })} /></Field>
              <Field label={t('admin.devices')}><input type="number" min="1" className="input" value={editing.devices} onChange={(e) => setEditing({ ...editing, devices: e.target.value })} /></Field>
            </div>
            {['fr', 'ar', 'en'].map((l) => (
              <Field key={l} label={`${t('admin.features')} ${l.toUpperCase()}`} hint={t('admin.onePerLine')}>
                <textarea rows={3} className="input" value={editing.features[l]} onChange={(e) => setEditing({ ...editing, features: { ...editing.features, [l]: e.target.value } })} />
              </Field>
            ))}
            <div className="grid gap-2 sm:grid-cols-2">
              <Toggle label={t('admin.popular')} checked={editing.is_popular} onChange={(v) => setEditing({ ...editing, is_popular: v })} />
              <Toggle label={t('admin.active')} checked={editing.is_active} onChange={(v) => setEditing({ ...editing, is_active: v })} />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function PromosAdmin() {
  const { t, lang } = useI18n();
  const [promos, setPromos] = useState(null);
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const data = await api.get('/admin/promos');
    setPromos(data.promos);
  }, []);
  useEffect(() => { load().catch((e) => setError(e.message)); }, [load]);

  async function create() {
    setBusy(true); setError('');
    try {
      await api.post('/admin/promos', {
        code: form.code, type: form.type, value: form.type === 'fixed' ? Math.round(Number(form.value) * 100) : Number(form.value),
        min_total_centimes: Math.round(Number(form.min_total || 0) * 100),
        max_uses: Number(form.max_uses || 0),
        expires_at: form.expires_at || null,
      });
      setForm(null);
      await load();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  async function toggle(promo) {
    try {
      await api.patch(`/admin/promos/${promo.id}`, { is_active: !promo.is_active });
      await load();
    } catch (err) { setError(err.message); }
  }

  if (!promos) return <Spinner label={t('common.loading')} />;
  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button className="btn-primary btn-sm" onClick={() => setForm({ code: '', type: 'percent', value: 10, min_total: 0, max_uses: 0, expires_at: '' })}>
          <Icon name="plus" size={14} /> {t('admin.newPromo')}
        </button>
      </div>
      {error && <Alert kind="error" onClose={() => setError('')}>{error}</Alert>}
      <div className="table-wrap">
        <table className="data">
          <thead><tr><th>{t('admin.code')}</th><th>{t('admin.type')}</th><th>{t('admin.value')}</th><th>{t('admin.uses')}</th><th>{t('admin.expiresAt')}</th><th>{t('common.status')}</th><th /></tr></thead>
          <tbody>
            {promos.map((p) => (
              <tr key={p.id}>
                <td className="whitespace-nowrap font-mono font-bold text-white" dir="ltr">{p.code}</td>
                <td className="text-xs">{p.type === 'percent' ? t('admin.percent') : t('admin.fixed')}</td>
                <td>{p.type === 'percent' ? `${p.value} %` : formatMAD(p.value, lang)}</td>
                <td>{p.uses}{p.max_uses ? ` / ${p.max_uses}` : ''}</td>
                <td className="text-xs">{p.expires_at ? formatDate(p.expires_at, lang) : '—'}</td>
                <td><span className={`pill ${p.is_active ? 'bg-emerald-400/10 text-emerald-300' : 'bg-slate-400/10 text-slate-400'}`}>{p.is_active ? t('admin.active') : t('status.expired')}</span></td>
                <td><button className="btn-ghost btn-sm" onClick={() => toggle(p)}>{p.is_active ? t('common.cancel') : t('admin.active')}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={!!form} title={t('admin.newPromo')} onClose={() => setForm(null)}
        footer={<><button className="btn-ghost" onClick={() => setForm(null)}>{t('common.cancel')}</button>
          <button className="btn-primary" disabled={busy || !form?.code} onClick={create}>{busy ? t('common.saving') : t('common.create')}</button></>}>
        {form && (
          <>
            <Field label={t('admin.code')}><input className="input" dir="ltr" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="BIENVENUE10" /></Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label={t('admin.type')}>
                <select className="input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                  <option value="percent">{t('admin.percent')}</option>
                  <option value="fixed">{t('admin.fixed')}</option>
                </select>
              </Field>
              <Field label={t('admin.value')}><input type="number" min="1" className="input" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} /></Field>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Field label={t('admin.minTotal')}><input type="number" min="0" className="input" value={form.min_total} onChange={(e) => setForm({ ...form, min_total: e.target.value })} /></Field>
              <Field label={t('admin.maxUses')}><input type="number" min="0" className="input" value={form.max_uses} onChange={(e) => setForm({ ...form, max_uses: e.target.value })} /></Field>
            </div>
            <Field label={t('admin.expiresAt')}><input type="date" className="input" value={form.expires_at} onChange={(e) => setForm({ ...form, expires_at: e.target.value })} /></Field>
          </>
        )}
      </Modal>
    </div>
  );
}

function SettingsAdmin() {
  const { t } = useI18n();
  const [s, setS] = useState(null);
  const [error, setError] = useState('');
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => { api.get('/admin/settings').then((d) => setS(d.settings)).catch((e) => setError(e.message)); }, []);

  function update(key, value) { setS((prev) => ({ ...prev, [key]: value })); setOk(false); }

  async function save() {
    setBusy(true); setError(''); setOk(false);
    try {
      const payload = {
        site_name: s.site_name, tagline: s.tagline, whatsapp_number: s.whatsapp_number,
        support_email: s.support_email, support_hours: s.support_hours,
        payments: s.payments, bank: s.bank, gateway_note: s.gateway_note,
        hero: s.hero, legal_notice: s.legal_notice,
      };
      const data = await api.patch('/admin/settings', payload);
      setS(data.settings);
      setOk(true);
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  if (!s) return <Spinner label={t('common.loading')} />;

  return (
    <div className="space-y-5">
      {error && <Alert kind="error" onClose={() => setError('')}>{error}</Alert>}
      {ok && <Alert kind="success" onClose={() => setOk(false)}>{t('admin.saved')}</Alert>}

      <div className="glass p-5">
        <h3 className="mb-4 text-sm font-bold text-white">{t('admin.settings')}</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t('admin.siteName')}><input className="input" value={s.site_name || ''} onChange={(e) => update('site_name', e.target.value)} /></Field>
          <Field label={t('admin.tagline')}><input className="input" value={s.tagline || ''} onChange={(e) => update('tagline', e.target.value)} /></Field>
          <Field label={t('admin.whatsappNumber')} hint="+212…"><input className="input" dir="ltr" value={s.whatsapp_number || ''} onChange={(e) => update('whatsapp_number', e.target.value)} /></Field>
          <Field label={t('admin.supportEmail')}><input className="input" dir="ltr" value={s.support_email || ''} onChange={(e) => update('support_email', e.target.value)} /></Field>
          <Field label={t('admin.supportHours')}><input className="input" value={s.support_hours || ''} onChange={(e) => update('support_hours', e.target.value)} /></Field>
        </div>
      </div>

      <div className="glass p-5">
        <h3 className="mb-4 text-sm font-bold text-white">{t('admin.paymentMethods')}</h3>
        <div className="grid gap-2 sm:grid-cols-3">
          <Toggle label={t('admin.bankEnabled')} checked={!!s.payments?.bank_transfer} onChange={(v) => update('payments', { ...s.payments, bank_transfer: v })} />
          <Toggle label={t('admin.codEnabled')} checked={!!s.payments?.cash_on_delivery} onChange={(v) => update('payments', { ...s.payments, cash_on_delivery: v })} />
          <Toggle label={t('admin.gatewayEnabled')} checked={!!s.payments?.gateway} onChange={(v) => update('payments', { ...s.payments, gateway: v })} />
        </div>
        <div className="mt-3">
          <Field label={t('admin.gatewayNote')}><input className="input" value={s.gateway_note || ''} onChange={(e) => update('gateway_note', e.target.value)} /></Field>
        </div>
      </div>

      <div className="glass p-5">
        <h3 className="mb-2 text-sm font-bold text-white">{t('admin.bankDetails')}</h3>
        {s.bank?.is_demo && (
          <p className="mb-4 rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs text-amber-200">{t('admin.bankDemo')}</p>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          {[['bank_name', t('admin.bankName')], ['account_name', t('admin.accountName')], ['rib', t('admin.rib')], ['iban', t('admin.iban')]].map(([key, label]) => (
            <Field key={key} label={label}>
              <input className="input" dir="ltr" value={s.bank?.[key] || ''} onChange={(e) => update('bank', { ...s.bank, [key]: e.target.value })} />
            </Field>
          ))}
          <div className="sm:col-span-2">
            <Field label={t('admin.bankNote')}><input className="input" value={s.bank?.note || ''} onChange={(e) => update('bank', { ...s.bank, note: e.target.value })} /></Field>
          </div>
        </div>
      </div>

      <div className="glass p-5">
        <h3 className="mb-4 text-sm font-bold text-white">{t('admin.hero')}</h3>
        <div className="space-y-3">
          {['fr', 'ar', 'en'].map((l) => (
            <div key={l} className="grid gap-2 sm:grid-cols-[1fr_2fr]">
              <Field label={`Titre ${l.toUpperCase()}`}>
                <input className="input" dir={l === 'ar' ? 'rtl' : 'ltr'} value={s.hero?.[l]?.title || ''}
                  onChange={(e) => update('hero', { ...s.hero, [l]: { ...(s.hero?.[l] || {}), title: e.target.value } })} />
              </Field>
              <Field label={`Sous-titre ${l.toUpperCase()}`}>
                <input className="input" dir={l === 'ar' ? 'rtl' : 'ltr'} value={s.hero?.[l]?.subtitle || ''}
                  onChange={(e) => update('hero', { ...s.hero, [l]: { ...(s.hero?.[l] || {}), subtitle: e.target.value } })} />
              </Field>
            </div>
          ))}
        </div>
      </div>

      <div className="glass p-5">
        <Field label={t('admin.legalNotice')}>
          <textarea rows={2} className="input" value={s.legal_notice || ''} onChange={(e) => update('legal_notice', e.target.value)} />
        </Field>
      </div>

      <div className="sticky bottom-4 flex justify-end">
        <button className="btn-primary px-8" onClick={save} disabled={busy}>{busy ? t('common.saving') : t('common.save')}</button>
      </div>
    </div>
  );
}

export default function Admin() {
  const { t } = useI18n();
  const { user, settings, loadSettings, loadPlans } = useStore();
  const [section, setSection] = useState('overview');
  const [unread, setUnread] = useState(0);
  const [menu, setMenu] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const data = await api.get('/admin/notifications');
      setUnread(data.unread);
    } catch { /* ignore */ }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const nav = [
    { id: 'overview', label: t('admin.overview'), icon: 'dashboard' },
    { id: 'orders', label: t('admin.orders'), icon: 'orders' },
    { id: 'subs', label: t('admin.subs'), icon: 'tv' },
    { id: 'customers', label: t('admin.customers'), icon: 'users' },
    { id: 'plans', label: t('admin.plans'), icon: 'tag' },
    { id: 'promos', label: t('admin.promos'), icon: 'wallet' },
    { id: 'settings', label: t('admin.settings'), icon: 'settings' },
  ];

  async function markRead() {
    try { await api.post('/admin/notifications/read'); setUnread(0); } catch { /* ignore */ }
  }

  async function logout() {
    try { await api.post('/auth/logout'); } catch { /* ignore */ }
    window.location.href = '/';
  }

  return (
    <div className="min-h-screen bg-ink-950">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-ink-950/90 backdrop-blur-xl">
        <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link to="/"><Logo settings={settings} /></Link>
            <span className="hidden rounded-md bg-brand-500/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-brand-300 sm:inline">{t('admin.title')}</span>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={markRead} className="btn-ghost btn-sm relative" title={t('admin.orders')}>
              <Icon name="orders" size={15} />
              {unread > 0 && <span className="absolute -end-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">{unread}</span>}
            </button>
            <LangSwitcher className="hidden sm:block" />
            <Link to="/" className="btn-ghost btn-sm hidden sm:inline-flex"><Icon name="eye" size={15} /> {t('admin.backToSite')}</Link>
            <button onClick={logout} className="btn-ghost btn-sm"><Icon name="logout" size={15} /></button>
            <button onClick={() => setMenu((v) => !v)} className="btn-ghost btn-sm lg:hidden"><Icon name={menu ? 'close' : 'menu'} size={16} /></button>
          </div>
        </div>
        {menu && (
          <div className="border-t border-white/10 px-4 py-3 lg:hidden">
            <div className="grid grid-cols-2 gap-1">
              {nav.map((n) => (
                <button key={n.id} onClick={() => { setSection(n.id); setMenu(false); }}
                  className={`flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm ${section === n.id ? 'bg-brand-500/20 text-white' : 'text-slate-400'}`}>
                  <Icon name={n.icon} size={15} /> {n.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </header>

      <div className="mx-auto flex w-full max-w-7xl gap-6 px-4 py-6 sm:px-6">
        <aside className="hidden w-56 shrink-0 lg:block">
          <nav className="sticky top-24 space-y-1">
            {nav.map((n) => (
              <button key={n.id} onClick={() => setSection(n.id)}
                className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition ${section === n.id ? 'bg-gradient-to-r from-violet-600/30 to-blue-600/20 text-white' : 'text-slate-400 hover:bg-white/5 hover:text-white'}`}>
                <Icon name={n.icon} size={16} /> {n.label}
              </button>
            ))}
            <div className="mt-6 rounded-xl border border-white/10 bg-white/[0.03] p-3">
              <p className="text-[11px] uppercase tracking-wider text-slate-500">{t('admin.title')}</p>
              <p className="mt-1 truncate text-sm font-semibold text-white">{user?.full_name}</p>
              <p className="truncate text-[11px] text-slate-500" dir="ltr">{user?.email}</p>
            </div>
          </nav>
        </aside>

        <main className="min-w-0 flex-1">
          <h1 className="mb-5 font-display text-2xl font-extrabold text-white">{nav.find((n) => n.id === section)?.label}</h1>
          {section === 'overview' && <Overview onOpenOrders={() => setSection('orders')} />}
          {section === 'orders' && <Orders />}
          {section === 'subs' && <Subscriptions />}
          {section === 'customers' && <Customers />}
          {section === 'plans' && <PlansAdmin />}
          {section === 'promos' && <PromosAdmin />}
          {section === 'settings' && <SettingsAdmin />}
        </main>
      </div>
    </div>
  );
}
