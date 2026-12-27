import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from './api';

const StoreContext = createContext(null);

export function StoreProvider({ children }) {
  const [settings, setSettings] = useState(null);
  const [user, setUser] = useState(undefined); // undefined = loading, null = signed out
  const [plans, setPlans] = useState([]);

  const loadSettings = useCallback(async () => {
    const data = await api.get('/settings/public');
    setSettings(data);
    return data;
  }, []);

  const loadPlans = useCallback(async () => {
    const data = await api.get('/plans');
    setPlans(data.plans || []);
    return data.plans || [];
  }, []);

  const loadUser = useCallback(async () => {
    try {
      const data = await api.get('/auth/me');
      setUser(data.user || null);
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    loadSettings().catch(() => setSettings({ site_name: 'Premium IPTV' }));
    loadPlans().catch(() => setPlans([]));
    loadUser();
  }, [loadSettings, loadPlans, loadUser]);

  const value = useMemo(() => ({
    settings, setSettings, loadSettings,
    plans, setPlans, loadPlans,
    user, setUser, loadUser,
  }), [settings, plans, user, loadSettings, loadPlans, loadUser]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore outside provider');
  return ctx;
}

export function whatsappLink(number, text) {
  const clean = String(number || '').replace(/[^\d]/g, '');
  return `https://wa.me/${clean}?text=${encodeURIComponent(text || '')}`;
}
