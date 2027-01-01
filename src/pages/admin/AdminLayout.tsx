import { NavLink, Outlet } from 'react-router-dom';
import { Can } from '@/features/auth';
import { PageHeader } from '@/shared/ui';

/** Shared layout of the lazily loaded /admin/* module. */
export default function AdminLayout() {
  return (
    <>
      <PageHeader title="Administration" subtitle="User accounts, roles and security events" />
      <nav className="tabs" aria-label="Administration sections">
        <NavLink to="users" className="tabs__item">
          Users
        </NavLink>
        <NavLink to="roles" className="tabs__item">
          Roles and permissions
        </NavLink>
        <Can permission="audit:view">
          <NavLink to="audit" className="tabs__item">
            Audit log
          </NavLink>
        </Can>
      </nav>
      <Outlet />
    </>
  );
}
