import type { ReactNode } from 'react';
import { Outlet } from 'react-router-dom';
import type { Permission } from '@/core/auth/permissions';
import { usePermissions } from '../hooks';
import { AccessDenied } from './AccessDenied';

interface RequirePermissionProps {
  permission: Permission;
  /** Without children the guard is a layout route and renders the nested routes. */
  children?: ReactNode;
}

/**
 * Protected route component (role-based guard).
 * Used as the element of a parent route, it protects the whole subtree:
 *   { path: 'admin', element: <RequirePermission permission="users:manage" />, children: [...] }
 * Because the page components below are React.lazy chunks, a user without the
 * permission never even downloads their code.
 */
export function RequirePermission({ permission, children }: RequirePermissionProps) {
  const { can } = usePermissions();
  if (!can(permission)) return <AccessDenied reason={`permission "${permission}"`} />;
  return <>{children ?? <Outlet />}</>;
}
