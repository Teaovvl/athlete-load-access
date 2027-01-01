import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { ROLE_LABELS, ROLES } from '@/core/auth/permissions';
import type { UserRole } from '@/core/domain/types';
import { useAppDispatch, useAppSelector } from '@/shared/hooks/store';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import { AsyncView, EmptyState } from '@/shared/ui';
import type { UsersQuery } from '../api/adminApi';
import { fetchUsers, selectAdmin } from '../model/adminSlice';

/** /admin/users?role=manager&q=lee - server-side filtering driven by the URL. */
export function UsersListContainer() {
  const dispatch = useAppDispatch();
  const location = useLocation();
  const { users, usersStatus, usersError } = useAppSelector(selectAdmin);
  const [searchParams, setSearchParams] = useSearchParams();
  const query: UsersQuery = useMemo(() => {
    const role = searchParams.get('role') as UserRole | null;
    return { role: role && ROLES.includes(role) ? role : '', q: searchParams.get('q') ?? '' };
  }, [searchParams]);

  const [text, setText] = useState(query.q);
  const debounced = useDebouncedValue(text, 300);
  // Write to the URL only when the debounced text itself changed
  // (setSearchParams changes identity with every URL change).
  const lastWritten = useRef(debounced);
  useEffect(() => {
    if (lastWritten.current === debounced) return;
    lastWritten.current = debounced;
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (debounced) next.set('q', debounced);
        else next.delete('q');
        return next;
      },
      { replace: true },
    );
  }, [debounced, setSearchParams]);

  useEffect(() => {
    const promise = dispatch(fetchUsers(query));
    return () => promise.abort();
  }, [dispatch, query]);

  const setRole = (role: UserRole | '') =>
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      if (role) next.set('role', role);
      else next.delete('role');
      return next;
    });

  return (
    <>
      <div className="filters">
        <div className="segmented" role="group" aria-label="Role">
          {(['', ...ROLES] as (UserRole | '')[]).map((role) => (
            <button
              key={role || 'all'}
              type="button"
              className={`segmented__item ${query.role === role ? 'is-active' : ''}`}
              aria-pressed={query.role === role}
              onClick={() => setRole(role)}
            >
              {role ? ROLE_LABELS[role] : 'All roles'}
            </button>
          ))}
        </div>
        <input
          className="filters__search"
          type="search"
          placeholder="Search name or email…"
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-label="Search users"
        />
      </div>
      <AsyncView status={usersStatus} error={usersError} onRetry={() => void dispatch(fetchUsers(query))}>
        {users.length === 0 ? (
          <EmptyState message="No users match the filters." />
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Title</th>
                <th>Linked athlete</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>
                    <Link to={u.id} state={{ from: location.pathname + location.search }}>
                      {u.name}
                    </Link>
                  </td>
                  <td>{u.email}</td>
                  <td>
                    <span className={`role-badge role-badge--${u.role}`}>{ROLE_LABELS[u.role]}</span>
                  </td>
                  <td>{u.title}</td>
                  <td>{u.athleteId ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </AsyncView>
    </>
  );
}
