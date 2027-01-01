import { Outlet, useParams } from 'react-router-dom';
import { usePermissions } from '../hooks';
import { AccessDenied } from './AccessDenied';

/**
 * Object-level guard for /athletes/:athleteId/*.
 * Staff may open every athlete; an athlete only the record linked to their account.
 */
export function RequireAthleteAccess() {
  const { athleteId = '' } = useParams();
  const { canSeeAthlete } = usePermissions();
  if (!canSeeAthlete(athleteId)) {
    return <AccessDenied reason='"athletes:view-any", or "athletes:view-own" for your own record' />;
  }
  return <Outlet />;
}
