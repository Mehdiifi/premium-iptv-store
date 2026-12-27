import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useI18n } from '../i18n';
import { useStore } from '../store';
import { api } from '../api';
import { Alert } from '../components/ui';
import { Icon } from '../components/Icons';

export default function Login() {
  const { t } = useI18n();
  const { loadUser, settings } = useStore();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError(''); setBusy(true);
    try {
      await api.post('/auth/login', form);
      await loadUser();
      navigate('/compte');
    } catch (err) {
      setError(err.message);
    } finally { setBusy(false); }
  }

  return (
    <div className="section flex max-w-md flex-col py-16">
      <div className="glass p-7">
        <h1 className="font-display text-2xl font-extrabold text-white">{t('auth.loginTitle')}</h1>
        <p className="mt-1.5 text-sm text-slate-400">{t('auth.loginSubtitle')}</p>
        <form onSubmit={submit} className="mt-6 space-y-4">
          <div>
            <label className="label" htmlFor="email">{t('auth.email')}</label>
            <input id="email" type="email" className="input" required dir="ltr" value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })} autoComplete="email" />
          </div>
          <div>
            <label className="label" htmlFor="password">{t('auth.password')}</label>
            <input id="password" type="password" className="input" required value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })} autoComplete="current-password" />
          </div>
          {error && <Alert kind="error">{error}</Alert>}
          <button type="submit" className="btn-primary w-full" disabled={busy}>
            {busy ? '…' : t('auth.login')} <Icon name="arrow" size={16} />
          </button>
        </form>
        <p className="mt-5 text-center text-sm text-slate-400">
          {t('auth.noAccount')} <Link to="/inscription" className="font-semibold text-brand-400 hover:underline">{t('auth.register')}</Link>
        </p>
        <p className="mt-4 rounded-lg bg-white/[0.03] px-3 py-2 text-center text-[11px] text-slate-500">{t('auth.demoHint')}</p>
      </div>
    </div>
  );
}
