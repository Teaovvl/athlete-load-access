import { useAppSelector } from '@/shared/hooks/store';
import { ErrorState, Spinner } from '@/shared/ui';
import { AthleteSearchTable } from '../components/AthleteSearchTable';
import { AthleteSearchToolbar } from '../components/AthleteSearchToolbar';
import { RequestMonitor } from '../components/RequestMonitor';
import { useAthleteSearch } from '../hooks/useAthleteSearch';
import { selectSearchLog, selectSearchStats } from '../model/athleteSearchSlice';

/** Container of the athlete directory: URL-driven server-side search. */
export function AthleteSearchContainer() {
  const { query, updateQuery, refresh, items, total, status, error, isStale } = useAthleteSearch();
  const stats = useAppSelector(selectSearchStats);
  const log = useAppSelector(selectSearchLog);
  const firstLoad = status === 'loading' && items.length === 0;

  return (
    <>
      <AthleteSearchToolbar query={query} onChange={updateQuery} />
      <div className="search-status" aria-live="polite">
        {status === 'loading' ? (
          <span className="search-status__loading">
            <span className="spinner__circle" aria-hidden="true" /> Searching…
          </span>
        ) : status === 'succeeded' ? (
          <span>
            {total} athlete{total === 1 ? '' : 's'} found
          </span>
        ) : null}
        <button type="button" className="link-button" onClick={refresh}>
          Refresh
        </button>
      </div>
      {status === 'failed' ? (
        <ErrorState message={error ?? 'Search failed'} onRetry={refresh} />
      ) : firstLoad ? (
        <Spinner label="Searching athletes…" />
      ) : (
        <AthleteSearchTable items={items} dimmed={isStale} />
      )}
      <RequestMonitor stats={stats} log={log} />
    </>
  );
}
