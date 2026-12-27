import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import Home from './pages/Home';
import Plans from './pages/Plans';
import Checkout from './pages/Checkout';
import Confirmation from './pages/Confirmation';
import Login from './pages/Login';
import Register from './pages/Register';
import Account from './pages/Account';
import Admin from './pages/Admin';
import { useStore } from './store';

function Protected({ children, adminOnly = false }) {
  const { user } = useStore();
  if (user === undefined) return <div className="section py-24 text-center text-slate-500">…</div>;
  if (!user) return <Navigate to="/connexion" replace />;
  if (adminOnly && user.role !== 'admin') return <Navigate to="/compte" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/admin/*" element={<Protected adminOnly><Admin /></Protected>} />
      <Route path="*" element={
        <Layout>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/abonnements" element={<Plans />} />
            <Route path="/commander/:slug" element={<Checkout />} />
            <Route path="/commande/:id" element={<Confirmation />} />
            <Route path="/connexion" element={<Login />} />
            <Route path="/inscription" element={<Register />} />
            <Route path="/compte" element={<Protected><Account /></Protected>} />
            <Route path="*" element={<div className="section py-32 text-center"><h1 className="text-4xl font-extrabold text-white">404</h1><p className="mt-2 text-slate-400">Page introuvable.</p><a href="/" className="btn-primary mt-6">Accueil</a></div>} />
          </Routes>
        </Layout>
      } />
    </Routes>
  );
}
