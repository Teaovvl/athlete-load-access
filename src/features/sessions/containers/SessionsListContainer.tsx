import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAppSelector } from '@/shared/hooks/store';
import { AsyncView } from '@/shared/ui';
import { SessionFiltersBar } from '../components/SessionFiltersBar';
import { SessionsTable } from '../components/SessionsTable';
import { useSessions } from '../hooks/useSessions';
import { applySessionFilters, parseSessionFilters, type SessionFilters } from '../lib/sessionFilters';
import { selectLastCreatedId } from '../model/sessionsSlice';

/** Session history with query-string filters (?type=&period=). */
export function SessionsListContainer() {
  const { sessions, status, error, reload } = useSessions();
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = useMemo(() => parseSessionFilters(searchParams), [searchParams]);
  const visible = useMemo(() => applySessionFilters(sessions, filters), [sessions, filters]);
  // The session just created on /sessions/new is highlighted here:
  // the two routes communicate only through the store.
  const lastCreatedId = useAppSelector(selectLastCreatedId);

  const update = (patch: Partial<SessionFilters>) => {
    setSearchParams((current) => {
      const next = { ...parseSessionFilters(current), ...patch };
      const params = new URLSearchParams();
      if (next.type) params.set('type', next.type);
      if (next.period !== 'all') params.set('period', next.period);
      return params;
    });
  };

  return (
    <>
      <SessionFiltersBar filters={filters} count={visible.length} onChange={update} />
      <AsyncView status={status} error={error} onRetry={reload} loadingLabel="Loading sessions…">
        <SessionsTable sessions={visible} highlightId={lastCreatedId} />
      </AsyncView>
    </>
  );
}
