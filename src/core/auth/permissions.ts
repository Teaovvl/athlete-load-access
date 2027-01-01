/**
 * Role and permission model (RBAC).
 *
 * The application never asks "is this user an admin?". It asks "does this user
 * have the permission X?". Roles are only named sets of permissions, so a new
 * role or a changed policy is a change in this one file.
 *
 * The same table is used by the mock backend (src/mocks/handlers.ts), because
 * in this project both sides live in one repository. In a real system the
 * server has its own copy and is the only place where access is really
 * enforced: the checks in the browser only decide what to show.
 */
import type { User, UserRole } from '@/core/domain/types';

export const PERMISSIONS = [
  'dashboard:view', // team dashboard, team-wide KPIs and alerts
  'athletes:list', // squad roster and athlete search
  'athletes:view-any', // the profile and load of any athlete
  'athletes:view-own', // the profile and load of the athlete linked to the account
  'sessions:view', // session history (a user sees only their own sessions)
  'sessions:create', // plan a new session
  'sensorLog:view', // raw sensor records of the whole squad
  'settings:profile', // own profile
  'settings:workload', // ACWR thresholds and fusion weights
  'settings:system', // system settings (demo mode with server errors)
  'users:manage', // user accounts and roles
  'audit:view', // security audit log
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export const ROLE_PERMISSIONS: Record<UserRole, readonly Permission[]> = {
  admin: [...PERMISSIONS],
  manager: [
    'dashboard:view',
    'athletes:list',
    'athletes:view-any',
    'sessions:view',
    'sessions:create',
    'sensorLog:view',
    'settings:profile',
    'settings:workload',
  ],
  user: ['athletes:view-own', 'sessions:view', 'settings:profile'],
};

export const ROLES: readonly UserRole[] = ['admin', 'manager', 'user'];

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Administrator',
  manager: 'Manager',
  user: 'Regular user',
};

export const PERMISSION_LABELS: Record<Permission, string> = {
  'dashboard:view': 'Team dashboard',
  'athletes:list': 'Athlete roster and search',
  'athletes:view-any': 'Any athlete profile and load',
  'athletes:view-own': 'Own athlete profile and load',
  'sessions:view': 'Session history',
  'sessions:create': 'Create sessions',
  'sensorLog:view': 'Sensor log (raw data)',
  'settings:profile': 'Own profile',
  'settings:workload': 'Risk thresholds and fusion weights',
  'settings:system': 'System settings',
  'users:manage': 'User and role management',
  'audit:view': 'Security audit log',
};

export function hasPermission(user: Pick<User, 'role'> | null | undefined, permission: Permission): boolean {
  if (!user) return false;
  return ROLE_PERMISSIONS[user.role].includes(permission);
}

/**
 * Object-level rule on top of the role: an athlete may open only their own
 * record, staff may open any record.
 */
export function canViewAthlete(user: Pick<User, 'role' | 'athleteId'> | null | undefined, athleteId: string): boolean {
  if (!user) return false;
  if (hasPermission(user, 'athletes:view-any')) return true;
  return hasPermission(user, 'athletes:view-own') && user.athleteId === athleteId;
}

/** Start page of a role (used by "/" and after login). */
export function homePath(user: Pick<User, 'role' | 'athleteId'>): string {
  if (hasPermission(user, 'dashboard:view')) return '/';
  if (user.athleteId) return `/athletes/${user.athleteId}`;
  return '/settings/profile';
}
