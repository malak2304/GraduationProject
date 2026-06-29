import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import logo from '../../assets/logo.png';
import { ToastProvider, Panel } from './ui';
import { clearAuth } from '../../utils/auth';
import { dashboardApi } from './adminApi';
import UsersSection from './sections/UsersSection';
import ProvidersSection from './sections/ProvidersSection';
import PlacesSection from './sections/PlacesSection';
import CategoriesSection from './sections/CategoriesSection';
import LookupSection from './sections/LookupSection';
import IssuesSection from './sections/IssuesSection';
import { languagesApi } from './adminApi';

const NAV = [
  { key: 'overview', label: 'Overview', icon: 'fa-gauge-high' },
  { key: 'users', label: 'Users', icon: 'fa-users' },
  { key: 'providers', label: 'Providers', icon: 'fa-user-tie' },
  { key: 'places', label: 'Places', icon: 'fa-location-dot' },
  { key: 'categories', label: 'Categories', icon: 'fa-layer-group' },
  { key: 'languages', label: 'Languages', icon: 'fa-language' },
  { key: 'issues', label: 'Issues', icon: 'fa-circle-exclamation' },
];

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [active, setActive] = useState('overview');

  const logout = () => {
    clearAuth();
    navigate('/login');
  };

  return (
    <ToastProvider>
      <div className="min-h-screen flex bg-[#1b1622] text-white" dir="ltr">
        {/* Sidebar */}
        <aside className="w-64 shrink-0 bg-gradient-to-b from-[#965C3F]/25 to-[#4B698B]/25 border-r border-white/10 flex flex-col">
          <div className="px-6 py-6 flex items-center gap-3 border-b border-white/10">
            <img src={logo} alt="Sawah" className="h-10 object-contain" />
            <div>
              <p className="font-bold leading-tight">Sawah</p>
              <p className="text-white/50 text-xs">Admin</p>
            </div>
          </div>
          <nav className="flex-1 p-3 flex flex-col gap-1">
            {NAV.map((n) => (
              <button
                key={n.key}
                onClick={() => setActive(n.key)}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition ${active === n.key ? 'bg-white text-[#2F5585]' : 'text-white/75 hover:bg-white/10'
                  }`}
              >
                <i className={`fa-solid ${n.icon} w-5 text-center`} />
                {n.label}
              </button>
            ))}
          </nav>
          <button
            onClick={logout}
            className="m-3 flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium text-red-200 hover:bg-red-500/15 transition"
          >
            <i className="fa-solid fa-arrow-right-from-bracket w-5 text-center" />
            Logout
          </button>
        </aside>

        {/* Main */}
        <main className="flex-1 min-w-0 flex flex-col">
          <header className="px-8 py-5 border-b border-white/10">
            <h1 className="text-xl font-bold capitalize">{NAV.find((n) => n.key === active)?.label}</h1>
          </header>
          <div className="flex-1 p-8 overflow-y-auto">
            {active === 'overview' && <Overview onJump={setActive} />}
            {active === 'users' && <UsersSection />}
            {active === 'providers' && <ProvidersSection />}
            {active === 'places' && <PlacesSection />}
            {active === 'categories' && <CategoriesSection />}
            {active === 'languages' && <LookupSection title="Languages" singular="Language" api={languagesApi} />}
            {active === 'issues' && <IssuesSection />}
          </div>
        </main>
      </div>
    </ToastProvider>
  );
}

/* ──────────────────────────── Overview ──────────────────────────── */
function Overview({ onJump }) {
  const [stats, setStats] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    let alive = true;
    dashboardApi.overview()
      .then((data) => {
        console.log('Admin dashboard overview:', data);
        if (alive) setStats(data || {});
      })
      .catch((e) => {
        console.warn('Admin overview error:', e.response?.status, e.response?.data || e.message);
        if (alive) { setStats({}); setErr(`[${e.response?.status ?? 'ERR'}] ${e.response?.data?.message || e.message}`); }
      });
    return () => { alive = false; };
  }, []);

  const cards = [
    { key: 'users', label: 'Users', value: stats?.totalUsers, icon: 'fa-users', tone: 'from-[#4B698B]/40' },
    { key: 'providers', label: 'Providers', value: stats?.totalProviders, icon: 'fa-user-tie', tone: 'from-[#965C3F]/40' },
    { key: 'providers', label: 'Pending approvals', value: stats?.pendingApprovals, icon: 'fa-hourglass-half', tone: 'from-amber-500/30' },
    { key: 'places', label: 'Places', value: stats?.totalPlaces, icon: 'fa-location-dot', tone: 'from-emerald-500/30' },
    { key: 'categories', label: 'Categories', value: stats?.totalCategories, icon: 'fa-layer-group', tone: 'from-purple-500/30' },
  ];

  return (
    <div className="flex flex-col gap-6">
      {err && (
        <div className="rounded-xl bg-red-500/15 border border-red-500/40 text-red-200 text-sm px-4 py-2">
          Overview failed: {err}
        </div>
      )}
      <div className="grid grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-4">
        {cards.map((c, i) => (
          <button
            key={i}
            onClick={() => onJump(c.key)}
            className={`text-left rounded-2xl bg-gradient-to-br ${c.tone} to-white/5 border border-white/10 p-5 hover:border-white/25 transition`}
          >
            <i className={`fa-solid ${c.icon} text-white/60 text-lg mb-3`} />
            <p className="text-3xl font-bold">{c.value ?? '—'}</p>
            <p className="text-white/60 text-sm mt-1">{c.label}</p>
          </button>
        ))}
      </div>

      <Panel title="Quick actions">
        <div className="flex flex-wrap gap-3">
          <QuickLink onClick={() => onJump('places')} icon="fa-plus" label="Add a place" />
          <QuickLink onClick={() => onJump('providers')} icon="fa-user-check" label="Review providers" />
          <QuickLink onClick={() => onJump('categories')} icon="fa-layer-group" label="Manage categories" />
          <QuickLink onClick={() => onJump('issues')} icon="fa-circle-exclamation" label="Handle issues" />
        </div>
      </Panel>
    </div>
  );
}

function QuickLink({ onClick, icon, label }) {
  return (
    <button onClick={onClick} className="flex items-center gap-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 px-4 py-2.5 text-sm font-medium transition">
      <i className={`fa-solid ${icon}`} />
      {label}
    </button>
  );
}
