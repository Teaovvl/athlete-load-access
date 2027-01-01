import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { hasPermission, homePath } from '@/core/auth/permissions';
import { usePermissions } from '../hooks';

/** Index route "/": the team dashboard for staff, the own profile for an athlete. */
export function HomeRoute({ children }: { children: ReactNode }) {
  const { user } = usePermissions();
  if (user && !hasPermission(user, 'dashboard:view')) return <Navigate to={homePath(user)} replace />;
  return <>{children}</>;
}
