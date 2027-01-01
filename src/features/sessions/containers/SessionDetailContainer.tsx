import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '@/shared/hooks/store';
import { formatShortDate } from '@/shared/lib/dates';
import { AsyncView, Card, EmptyState, PageHeader, StatTile } from '@/shared/ui';
import { SessionTypeBadge } from '../components/SessionTypeBadge';
import { fetchSessionDetail, selectSessionDetail } from '../model/sessionDetailSlice';

/** /sessions/:sessionId - the URL parameter drives the request. */
export function SessionDetailContainer({ sessionId }: { sessionId: string }) {
  const dispatch = useAppDispatch();
  const location = useLocation();
  const detail = useAppSelector(selectSessionDetail);

  useEffect(() => {
    const promise = dispatch(fetchSessionDetail(sessionId));
    return () => promise.abort();
  }, [dispatch, sessionId]);

  const from = (location.state as { from?: string } | null)?.from ?? '/sessions';
  const data = detail.sessionId === sessionId ? detail.data : null;

  return (
    <>
      <Link to={from} className="back-link">
        ← Back to the sessions
      </Link>
      <PageHeader
        title={data ? data.session.title : 'Session'}
        subtitle={data ? `${formatShortDate(data.session.date)} · ${data.session.durationMin} min` : undefined}
        actions={data ? <SessionTypeBadge type={data.session.type} /> : undefined}
      />
      <AsyncView
        status={data ? 'succeeded' : detail.status}
        error={detail.error}
        onRetry={() => void dispatch(fetchSessionDetail(sessionId))}
        loadingLabel="Loading the session…"
      >
        {data && (
          <>
            <div className="kpis">
              <StatTile label="Participants" value={data.session.athleteIds.length} />
              <StatTile label="Duration" value={`${data.session.durationMin} min`} />
              <StatTile label="Type" value={data.session.type} />
            </div>
            <Card title="Sensor summary by participant">
              {data.participants.length === 0 ? (
                <EmptyState message="No participant data is visible to you." />
              ) : (
                <table className="table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Athlete</th>
                      <th>Position</th>
                      <th className="num">Distance, m</th>
                      <th className="num">Avg HR</th>
                      <th className="num">RPE</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.participants.map((p) => (
                      <tr key={p.id}>
                        <td>{p.number}</td>
                        <td>
                          <Link to={`/athletes/${p.id}`}>{p.name}</Link>
                        </td>
                        <td>{p.position}</td>
                        <td className="num">{p.distanceM ?? '—'}</td>
                        <td className="num">{p.avgHr ?? '—'}</td>
                        <td className="num">{p.rpe ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {data.hiddenParticipants > 0 && (
                <p className="hint">
                  {data.hiddenParticipants} other participants are hidden: their data is visible to staff only.
                </p>
              )}
            </Card>
          </>
        )}
      </AsyncView>
    </>
  );
}
