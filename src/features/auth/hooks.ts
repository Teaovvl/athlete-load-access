import { useCallback } from 'react';
import { canViewAthlete, hasPermission, type Permission } from '@/core/auth/permissions';
import { useAppSelector } from '@/shared/hooks/store';
import { selectCurrentUser } from './model/authSlice';

/** `can('sessions:create')` - the one question components ask about access. */
export function usePermissions() {
  const user = useAppSelector(selectCurrentUser);
  const can = useCallback((permission: Permission) => hasPermission(user, permission), [user]);
  const canSeeAthlete = useCallback((athleteId: string) => canViewAthlete(user, athleteId), [user]);
  return { user, can, canSeeAthlete };
}
