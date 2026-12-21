import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../features/auth/AuthContext.jsx';
import { NotificationsProvider } from '../../features/notifications/NotificationsContext.jsx';
import NotificationBell from '../../features/notifications/NotificationBell.jsx';
import GlobalSearch from './GlobalSearch.jsx';
import Logo from '../../shared/Logo.jsx';
import AssistantPanel from '../../features/assistant/AssistantPanel.jsx';
import { useNotifications } from '../../features/notifications/NotificationsContext.jsx';

const links = [
  ['Dashboard', '/'],
  ['Projects', '/projects'],
  ['My tasks', '/my-tasks'],
  ['Calendar', '/calendar'],
  ['Members', '/members'],
  ['Notifications', '/notifications'],
  ['Analytics', '/analytics'],
  ['Settings', '/settings'],
];


function Brand() {
  return (
    <div className="mb-6 px-2 pt-2">
      <Logo />
    </div>
  );
}
function NavLinks({ items }) {
  const { unreadCount } = useNotifications();
  return (
    <nav className="grid gap-1">
      {items.map(([label, to]) => (
        <NavLink
          key={to}
          to={to}
          end={to === '/'}
          className={({ isActive }) =>
            `rounded-lg px-3 py-2 text-sm font-medium ${
              isActive ? 'bg-indigo-50 text-indigo-800' : 'text-slate-500 hover:bg-slate-50'
            }`
          }
        >
          <span className="flex items-center justify-between gap-2">
            {label}
            {to === '/notifications' && unreadCount > 0 && (
              <span className="rounded-full bg-red-600 px-1.5 text-[11px] font-bold leading-5 text-white">{unreadCount}</span>
            )}
          </span>
        </NavLink>
      ))}
    </nav>
  );
}

export default function AppShell() {
  const { user, activeOrg, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const initials = user.name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  
const [dataVersion, setDataVersion] = useState(0);

  // a member has no use for the Members page, so the link is hidden for them
  const visibleLinks = links.filter(([label]) => label !== 'Members' || activeOrg?.role !== 'MEMBER');

  // close the phone menu after choosing a page
  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  // Esc closes it too
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e) => e.key === 'Escape' && setMenuOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  return (
    <NotificationsProvider>
      <div className="flex min-h-screen bg-slate-100 text-slate-900">
        <aside className="hidden w-60 shrink-0 border-r border-slate-200 bg-white p-3 md:block">
          <Brand />
          <NavLinks items={visibleLinks} />
        </aside>

        {menuOpen && (
          <div className="fixed inset-0 z-50 md:hidden">
            <button
              aria-label="Close menu"
              onClick={() => setMenuOpen(false)}
              className="absolute inset-0 bg-slate-900/60"
            />
            <aside className="relative h-full w-64 bg-white p-3 shadow-2xl">
              <Brand />
              <NavLinks items={visibleLinks} />
            </aside>
          </div>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <button
                onClick={() => setMenuOpen(true)}
                aria-label="Open menu"
                className="grid size-10 shrink-0 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 md:hidden"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <path d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>
              <GlobalSearch />
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <NotificationBell />
              <div className="hidden text-right text-xs leading-tight sm:block">
                <div className="font-semibold">{user.name}</div>
                <div className="text-slate-500">{activeOrg?.role}</div>
              </div>
              <div className="grid size-9 place-items-center rounded-full bg-indigo-600 text-sm font-bold text-white">{initials}</div>
              <button onClick={logout} className="hidden rounded-lg border border-slate-200 px-3 py-1.5 text-sm hover:bg-slate-50 sm:block">
                Log out
              </button>
            </div>
          </header>
          <main key={dataVersion} className="p-4 sm:p-6"><Outlet /></main>
        </div>
      </div>
      <AssistantPanel onChanged={() => setDataVersion((v) => v + 1)} />
    </NotificationsProvider>
  );
}