import { useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { homePath, ROLE_LABELS } from '@/core/auth/permissions';
import { useAppDispatch, useAppSelector } from '@/shared/hooks/store';
import { reportRouteDenied, selectCurrentUser } from '../model/authSlice';

/**
 * "403" screen rendered in place of a protected route. The URL stays as it is,
 * so the user sees what they tried to open, and the attempt is reported to
 * the server's audit log.
 */
export function AccessDenied({ reason }: { reason: string }) {
  const dispatch = useAppDispatch();
  const location = useLocation();
  const user = useAppSelector(selectCurrentUser);
  const reported = useRef<string | null>(null);
  const path = location.pathname + location.search;

  useEffect(() => {
    // The ref keeps React StrictMode (effects run twice in development)
    // from reporting the same attempt twice.
    if (reported.current === path) return;
    reported.current = path;
    void dispatch(reportRouteDenied({ path, reason }));
  }, [dispatch, path, reason]);

  return (
    <div className="access-denied" role="alert">
      <div className="access-denied__code">403</div>
      <h1>Access denied</h1>
      <p>
        Your role <strong>{user ? ROLE_LABELS[user.role] : 'guest'}</strong> cannot open <code>{location.pathname}</code>.
      </p>
      <p className="muted">Required: {reason}</p>
      {user && (
        <Link className="button" to={homePath(user)}>
          Go to my start page
        </Link>
      )}
    </div>
  );
}
