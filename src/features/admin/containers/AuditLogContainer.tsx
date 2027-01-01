import { useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ROLE_LABELS } from '@/core/auth/permissions';
import type { AuditEventType } from '@/core/domain/types';
import { useAppDispatch, useAppSelector } from '@/shared/hooks/store';
import { AsyncView, EmptyState } from '@/shared/ui';
import { fetchAudit, selectAdmin } from '../model/adminSlice';

const TYPE_LABELS: Record<AuditEventType, string> = {
  login: 'Sign-in',
  'login-failed': 'Failed sign-in',
  'api-denied': 'API request denied (403)',
  'route-denied': 'Page denied by a route guard',
  'role-changed': 'Role changed',
};
const TYPES = Object.keys(TYPE_LABELS) as AuditEventType[];

/** /admin/audit?type=api-denied - the security log of the mock server. */
export function AuditLogContainer() {
  const dispatch = useAppDispatch();
  const { audit, auditStatus, auditError } = useAppSelector(selectAdmin);
  const [searchParams, setSearchParams] = useSearchParams();
  const type = searchParams.get('type') as AuditEventType | null;
  const visible = useMemo(() => (type ? audit.filter((e) => e.type === type) : audit), [audit, type]);

  useEffect(() => {
    const promise = dispatch(fetchAudit());
    return () => promise.abort();
  }, [dispatch]);

  return (
    <>
      <div className="filters">
        <select
          value={type ?? ''}
          onChange={(e) => setSearchParams(e.target.value ? { type: e.target.value } : {})}
          aria-label="Event type"
        >
          <option value="">All events</option>
          {TYPES.map((t) => (
            <option key={t} value={t}>
              {TYPE_LABELS[t]}
            </option>
          ))}
        </select>
        <button type="button" className="button button--secondary" onClick={() => void dispatch(fetchAudit())}>
          ↻ Refresh
        </button>
        <span className="filters__count">{visible.length} events</span>
      </div>
      <AsyncView status={auditStatus} error={auditError} onRetry={() => void dispatch(fetchAudit())}>
        {visible.length === 0 ? (
          <EmptyState message="No events yet." />
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Event</th>
                <th>User</th>
                <th>Role</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((e) => (
                <tr key={e.id} className={e.type.endsWith('denied') || e.type === 'login-failed' ? 'row--danger' : undefined}>
                  <td>{new Date(e.at).toLocaleTimeString()}</td>
                  <td>{TYPE_LABELS[e.type]}</td>
                  <td>{e.userName}</td>
                  <td>{e.role ? ROLE_LABELS[e.role] : '—'}</td>
                  <td>
                    <code>{e.detail}</code>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </AsyncView>
    </>
  );
}
