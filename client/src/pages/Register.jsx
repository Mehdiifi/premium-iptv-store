import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useI18n } from '../i18n';
import { useStore } from '../store';
import { api } from '../api';
import { Alert } from '../components/ui';
import { Icon } from '../components/Icons';

export default function Register() {
  const { t } = useI18n();
  const { loadUser } = useStore();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [form, setForm] = useState({
    full_name: params.get('name') || '',
    email: params.get('email') || '',
    whatsapp: '',
    password: '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError(''); setBusy(true);
    try {
      await api.post('/auth/register', form);
      await loadUser();
      navigate('/compte');
    } catch (err) {
      setError(err.message);
    } finally { setBusy(false); }
  }

  return (
    <div className="section flex max-w-md flex-col py-16">
      <div className="glass p-7">
        <h1 className="font-display text-2xl font-extrabold text-white">{t('auth.registerTitle')}</h1>
        <p className="mt-1.5 text-sm text-slate-400">{t('auth.registerSubtitle')}</p>
        <form onSubmit={submit} className="mt-6 space-y-4">
          <div>
            <label className="label" htmlFor="name">{t('common.name')}</label>
            <input id="name" className="input" required minLength={2} value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })} autoComplete="name" />
          </div>
          <div>
            <label className="label" htmlFor="email">{t('auth.email')}</label>
            <input id="email" type="email" className="input" required dir="ltr" value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })} autoComplete="email" />
          </div>
          <div>
            <label className="label" htmlFor="whatsapp">{t('common.whatsapp')}</label>
            <input id="whatsapp" type="tel" className="input" required dir="ltr" placeholder="+212661234567" value={form.whatsapp}
              onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} autoComplete="tel" />
          </div>
          <div>
            <label className="label" htmlFor="password">{t('auth.password')}</label>
            <input id="password" type="password" className="input" required minLength={8} value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })} autoComplete="new-password" />
            <p className="mt-1.5 text-[11px] text-slate-500">{t('auth.passwordHint')}</p>
          </div>
          {error && <Alert kind="error">{error}</Alert>}
          <button type="submit" className="btn-primary w-full" disabled={busy}>
            {busy ? '…' : t('auth.register')} <Icon name="arrow" size={16} />
          </button>
        </form>
        <p className="mt-5 text-center text-sm text-slate-400">
          {t('auth.haveAccount')} <Link to="/connexion" className="font-semibold text-brand-400 hover:underline">{t('auth.login')}</Link>
        </p>
      </div>
    </div>
  );
}
