import { useCallback, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '@/shared/hooks/store';
import {
  invalidateSearchCache,
  searchAthletes,
  selectSearchError,
  selectSearchErrorStatus,
  selectSearchItems,
  selectSearchKey,
  selectSearchStatus,
  selectSearchTotal,
} from '../model/athleteSearchSlice';
import { parseAthleteQuery, queryFromKey, queryKey, toSearchParams, type AthleteQuery } from '../lib/searchQuery';

/**
 * Connects the URL query string with the asynchronous search.
 * - The URL is read with useSearchParams and parsed into a typed query.
 * - The effect depends only on the canonical key, so the same query is never
 *   requested twice in a row (distinctUntilChanged).
 * - Cleanup aborts the running request when the query changes or the page is
 *   left (switchMap).
 */
export function useAthleteSearch() {
  const dispatch = useAppDispatch();
  const [searchParams, setSearchParams] = useSearchParams();
  const query = useMemo(() => parseAthleteQuery(searchParams), [searchParams]);
  const key = queryKey(query);

  useEffect(() => {
    const promise = dispatch(searchAthletes(queryFromKey(key)));
    return () => promise.abort();
  }, [dispatch, key]);

  /**
   * Text typed into the search box replaces the history entry (no entry per
   * keystroke); a changed filter adds one, so Back returns to the previous filter.
   */
  const updateQuery = useCallback(
    (patch: Partial<AthleteQuery>, options: { replace?: boolean } = {}) => {
      setSearchParams((current) => toSearchParams({ ...parseAthleteQuery(current), ...patch }), options);
    },
    [setSearchParams],
  );

  const refresh = useCallback(() => {
    dispatch(invalidateSearchCache());
    void dispatch(searchAthletes(queryFromKey(key)));
  }, [dispatch, key]);

  const items = useAppSelector(selectSearchItems);
  const total = useAppSelector(selectSearchTotal);
  const status = useAppSelector(selectSearchStatus);
  const error = useAppSelector(selectSearchError);
  const errorStatus = useAppSelector(selectSearchErrorStatus);
  const shownKey = useAppSelector(selectSearchKey);

  return {
    query,
    updateQuery,
    refresh,
    items,
    total,
    status,
    error,
    errorStatus,
    /** true while the shown items belong to an older query */
    isStale: shownKey !== key || status === 'loading',
  };
}
