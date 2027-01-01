import { useMemo } from 'react';
import { AsyncView } from '@/shared/ui';
import { SessionsTable } from '../components/SessionsTable';
import { useSessions } from '../hooks/useSessions';

/** "Sessions" tab of an athlete: sessions the athlete took part in. */
export function AthleteSessionsContainer({ athleteId }: { athleteId: string }) {
  const { sessions, status, error, reload } = useSessions();
  const own = useMemo(() => sessions.filter((s) => s.athleteIds.includes(athleteId)), [sessions, athleteId]);
  return (
    <AsyncView status={status} error={error} onRetry={reload} loadingLabel="Loading sessions…">
      <SessionsTable sessions={own} />
    </AsyncView>
  );
}
