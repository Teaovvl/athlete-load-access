import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { PERMISSION_LABELS, ROLE_LABELS, ROLE_PERMISSIONS, ROLES } from '@/core/auth/permissions';
import type { UserRole } from '@/core/domain/types';
import { useAppDispatch, useAppSelector } from '@/shared/hooks/store';
import { AsyncView, Card, EmptyState } from '@/shared/ui';
import { fetchUsers, selectAdmin, updateUserRole } from '../model/adminSlice';

/** /admin/users/:userId - change the role of one account. */
export function UserDetailContainer({ userId, currentUserId }: { userId: string; currentUserId: string }) {
  const dispatch = useAppDispatch();
  const location = useLocation();
  const { users, usersStatus, usersError, saving } = useAppSelector(selectAdmin);
  const user = users.find((u) => u.id === userId);
  const [role, setRole] = useState<UserRole | null>(null);

  // Opened directly by URL: the list is not in the store yet.
  useEffect(() => {
    if (!user) {
      const promise = dispatch(fetchUsers({ role: '', q: '' }));
      return () => promise.abort();
    }
  }, [dispatch, user]);

  const from = (location.state as { from?: string } | null)?.from ?? '/admin/users';
  const selected = role ?? user?.role ?? 'user';
  const save = saving[userId];
  const isSelf = userId === currentUserId;

  return (
    <>
      <Link to={from} className="back-link">
        ← Back to the users
      </Link>
      <AsyncView status={user ? 'succeeded' : usersStatus} error={usersError}>
        {!user ? (
          <EmptyState message="User not found." />
        ) : (
          <Card title={`${user.name} · ${user.email}`}>
            <div className="form-grid">
              <label className="field">
                <span>Role</span>
                <select
                  value={selected}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  disabled={isSelf || save?.status === 'loading'}
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </option>
                  ))}
                </select>
                {isSelf && <small>You cannot change your own role.</small>}
              </label>
              <div className="form-actions">
                <button
                  type="button"
                  className="button"
                  disabled={isSelf || selected === user.role || save?.status === 'loading'}
                  onClick={() => void dispatch(updateUserRole({ userId, role: selected }))}
                >
                  {save?.status === 'loading' ? 'Saving…' : 'Save role'}
                </button>
                {save?.status === 'failed' && <span className="form-error">{save.error}</span>}
                {save?.status === 'succeeded' && (
                  <span className="form-success">Saved. The new permissions apply to the next request of this user.</span>
                )}
              </div>
            </div>
            <h3 className="subheading">Permissions of the selected role</h3>
            <ul className="permission-list">
              {ROLE_PERMISSIONS[selected].map((p) => (
                <li key={p}>
                  <code>{p}</code> {PERMISSION_LABELS[p]}
                </li>
              ))}
            </ul>
          </Card>
        )}
      </AsyncView>
    </>
  );
}
