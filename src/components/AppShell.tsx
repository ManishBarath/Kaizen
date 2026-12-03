import { Activity, BarChart3, BookOpen, CalendarCheck, CalendarRange, Ellipsis, Flame, KeyRound, LogOut, Moon, StickyNote, Sun, SunMedium, Target, TrendingUp, Trophy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { endSession } from '../api/session';
import { useTheme } from '../theme';
import { forgetOfflineData, pendingCount } from '../offline/offline';
import { prepareOffline } from '../offline/warm';
import { OfflineStatus } from './OfflineStatus';

const NAV_ITEMS = [
  { path: '/today', label: 'Today', icon: SunMedium },
  { path: '/monthly', label: 'Habits', icon: CalendarCheck },
  { path: '/daily', label: 'Journal', icon: BookOpen },
  { path: '/weekly', label: 'Weekly', icon: CalendarRange },
  { path: '/progress', label: 'Progress', icon: Flame },
  { path: '/goals', label: 'Goals', icon: Target },
  { path: '/review', label: 'Review', icon: BarChart3 },
  { path: '/challenges', label: 'Challenges', icon: Trophy },
  { path: '/whiteboard', label: 'Board', icon: StickyNote },
  { path: '/quotex', label: 'Quotex', icon: TrendingUp },
];

// Phones show the first four tabs; the rest sit under "More".
const PHONE_TABS = 4;

// Sidebar on wide screens, top bar plus bottom tabs on phones.
export const AppShell = () => {
  const { isDark, toggle } = useTheme();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [menuPath, setMenuPath] = useState<string | null>(null);
  const menuOpen = menuPath === pathname; // navigating closes the menu
  const moreItems = NAV_ITEMS.slice(PHONE_TABS);
  const inMore = moreItems.some((item) => item.path === pathname);

  useEffect(() => {
    void prepareOffline();
  }, []);

  const logout = () => {
    const waiting = pendingCount();
    if (waiting && !window.confirm(`${waiting} change(s) have not reached the server yet. Log out and lose them?`)) return;
    forgetOfflineData();
    endSession();
    navigate('/auth');
  };

  const brand = (
    <span className="flex items-center gap-2 text-lg font-semibold">
      <Activity className="h-5 w-5 text-accent" />
      Kaizen
    </span>
  );

  const actions = (
    <>
      <button className="icon-btn" onClick={toggle} aria-label={isDark ? 'Use light theme' : 'Use dark theme'}>
        {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
      </button>
      <NavLink to="/account" className="icon-btn" aria-label="Account">
        <KeyRound className="h-5 w-5" />
      </NavLink>
      <button className="icon-btn" onClick={logout} aria-label="Log out">
        <LogOut className="h-5 w-5" />
      </button>
    </>
  );

  return (
    <div className="min-h-screen md:flex">
      <aside className="sticky top-0 hidden h-screen w-56 shrink-0 flex-col border-r border-line bg-surface p-4 md:flex">
        <div className="px-3 py-2">{brand}</div>
        <nav className="mt-6 flex-1 space-y-1">
          {NAV_ITEMS.map(({ path, label, icon: Icon }) => (
            <NavLink
              key={path}
              to={path}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${isActive ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-subtle hover:text-ink'}`
              }
            >
              <Icon className="h-5 w-5" />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="flex gap-1 border-t border-line pt-3">{actions}</div>
      </aside>

      <header className="flex items-center justify-between border-b border-line bg-surface px-4 py-2 md:hidden">
        {brand}
        <div className="flex gap-1">{actions}</div>
      </header>

      <main className="min-w-0 flex-1 pb-20 md:pb-0">
        <OfflineStatus />
        <Outlet />
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-50 flex border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden">
        {NAV_ITEMS.slice(0, PHONE_TABS).map(({ path, label, icon: Icon }) => (
          <NavLink
            key={path}
            to={path}
            className={({ isActive }) =>
              `flex min-w-0 flex-1 flex-col items-center gap-1 py-2 text-[11px] font-medium ${isActive ? 'text-accent' : 'text-muted'}`
            }
          >
            <Icon className="h-5 w-5" />
            {label}
          </NavLink>
        ))}
        <button
          onClick={() => setMenuPath(menuOpen ? null : pathname)}
          aria-expanded={menuOpen}
          className={`flex min-w-0 flex-1 flex-col items-center gap-1 py-2 text-[11px] font-medium ${inMore || menuOpen ? 'text-accent' : 'text-muted'}`}
        >
          <Ellipsis className="h-5 w-5" />
          More
        </button>
        {menuOpen && (
          <div className="absolute bottom-full right-2 mb-2 w-48 rounded-2xl border border-line bg-surface p-2 shadow-lg">
            {moreItems.map(({ path, label, icon: Icon }) => (
              <NavLink key={path} to={path} onClick={() => setMenuPath(null)} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-subtle">
                <Icon className="h-5 w-5 text-muted" />
                {label}
              </NavLink>
            ))}
          </div>
        )}
      </nav>
    </div>
  );
};
