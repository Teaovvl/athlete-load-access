import { useCallback, useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '@/shared/hooks/store';
import { fetchAthleteDetail, selectAthleteDetailEntry } from '../model/athleteDetailSlice';

/**
 * Loads the athlete named by the route parameter; a new parameter cancels the
 * old request. Called once, by the layout route of /athletes/:athleteId, so the
 * nested tabs never send a request of their own (see useAthleteDetailData).
 */
export function useLoadAthleteDetail(athleteId: string) {
  const dispatch = useAppDispatch();
  useEffect(() => {
    const promise = dispatch(fetchAthleteDetail({ athleteId }));
    return () => promise.abort();
  }, [dispatch, athleteId]);
  return useAthleteDetailData(athleteId);
}

/** Read-only access to the athlete detail already requested by the layout. */
export function useAthleteDetailData(athleteId: string) {
  const dispatch = useAppDispatch();
  const entry = useAppSelector((state) => selectAthleteDetailEntry(state, athleteId));

  const reload = useCallback(
    () => void dispatch(fetchAthleteDetail({ athleteId, force: true })),
    [dispatch, athleteId],
  );
  return { ...entry, reload };
}
