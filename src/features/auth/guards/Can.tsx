import type { ReactNode } from 'react';
import type { Permission } from '@/core/auth/permissions';
import { usePermissions } from '../hooks';

interface CanProps {
  permission: Permission;
  children: ReactNode;
  /** Rendered instead of the children when the permission is missing. */
  fallback?: ReactNode;
}

/** Shows a part of a page (a button, a form, a nav item) only to users who may use it. */
export function Can({ permission, children, fallback = null }: CanProps) {
  const { can } = usePermissions();
  return <>{can(permission) ? children : fallback}</>;
}
