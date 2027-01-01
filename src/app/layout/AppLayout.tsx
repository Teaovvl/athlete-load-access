import { Suspense } from 'react';
import { NavLink, Outlet, ScrollRestoration, useLocation } from 'react-router-dom';
import type { Permission } from '@/core/auth/permissions';
import { AlertsBellContainer } from '@/features/alerts';
import { Can, UserMenuContainer, usePermissions } from '@/features/auth';
import { Spinner } from '@/shared/ui';

interface NavItem {
  to: string;
  label: string;
  end?: boolean;
  /** shown when the user has this permission */
  permission: Permission;
  /** ...and does not have this one (e.g. "My profile" is only for athletes) */
  unless?: Permission;
}

/** Shared layout of all protected routes: sidebar, top bar, nested page in <Outlet />. */
export function AppLayout() {
  const { user, can } = usePermissions();
  const location = useLocation();
  const nav: NavItem[] = [
    { to: '/', label: 'Dashboard', end: true, permission: 'dashboard:view' },
    { to: '/athletes', label: 'Athletes', permission: 'athletes:list' },
    {
      to: `/athletes/${user?.athleteId ?? ''}`,
      label: 'My profile',
      permission: 'athletes:view-own',
      unless: 'athletes:view-any',
    },
    { to: '/sessions', label: can('athletes:view-any') ? 'Sessions' : 'My sessions', permission: 'sessions:view' },
    { to: '/sensor-log', label: 'Sensor log', permission: 'sensorLog:view' },
    { to: '/settings', label: 'Settings', permission: 'settings:profile' },
    { to: '/admin', label: 'Administration', permission: 'users:manage' },
  ];

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="sidebar__brand">
          <span className="sidebar__logo" aria-hidden="true">◎</span>
          <span>
            Athlete Load
            <br />
            Monitor
          </span>
        </div>
        <nav className="sidebar__nav">
          {nav
            .filter((item) => can(item.permission) && !(item.unless && can(item.unless)))
            .map((item) => (
              <NavLink key={item.label} to={item.to} end={item.end} className="sidebar__link">
                {item.label}
              </NavLink>
            ))}
        </nav>
      </aside>
      <div className="main">
        <header className="topbar">
          <Can permission="dashboard:view">
            <AlertsBellContainer />
          </Can>
          <UserMenuContainer />
        </header>
        <main className="content">
          {/* The key resets an error or a spinner of one page when another page opens. */}
          <Suspense key={location.pathname.split('/')[1]} fallback={<Spinner />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
      {/* Restores the scroll position on Back/Forward, starts new pages at the top. */}
      <ScrollRestoration />
    </div>
  );
}
