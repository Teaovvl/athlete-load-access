import { NavLink, Outlet } from 'react-router-dom';
import type { Permission } from '@/core/auth/permissions';
import { usePermissions } from '@/features/auth';
import { PageHeader } from '@/shared/ui';

const TABS: { to: string; label: string; permission: Permission }[] = [
  { to: 'profile', label: 'Profile', permission: 'settings:profile' },
  { to: 'workload', label: 'Workload model', permission: 'settings:workload' },
  { to: 'system', label: 'System', permission: 'settings:system' },
];

/** Shared layout of /settings/*: every user sees only the tabs they may open. */
export default function SettingsLayout() {
  const { can } = usePermissions();
  return (
    <>
      <PageHeader title="Settings" subtitle="Profile, workload model and system parameters" />
      <nav className="tabs" aria-label="Settings sections">
        {TABS.filter((tab) => can(tab.permission)).map((tab) => (
          <NavLink key={tab.to} to={tab.to} className="tabs__item">
            {tab.label}
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </>
  );
}
