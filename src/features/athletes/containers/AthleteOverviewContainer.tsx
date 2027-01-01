import { formatShortDate } from '@/shared/lib/dates';
import { AsyncView, Card, RiskBadge, StatTile } from '@/shared/ui';
import { AthleteProfileCard } from '../components/AthleteProfileCard';
import { useAthleteDetailData } from '../hooks/useAthleteDetail';

const RISK_TONE = { high: 'danger', elevated: 'warning', optimal: 'good', low: 'default', unknown: 'default' } as const;

/** "Overview" tab: data of GET /api/athletes/:id (loaded by the parent layout). */
export function AthleteOverviewContainer({ athleteId }: { athleteId: string }) {
  const { status, data, error, reload } = useAthleteDetailData(athleteId);
  return (
    <AsyncView status={data ? 'succeeded' : status} error={error} onRetry={reload} loadingLabel="Loading athlete…">
      {data && (
        <>
          <div className="kpis">
            <StatTile
              label="ACWR (server)"
              value={data.summary.acwr?.toFixed(2) ?? '—'}
              tone={RISK_TONE[data.summary.risk]}
              hint="acute 7 d / chronic 28 d"
            />
            <StatTile label="Acute load" value={data.summary.acute} hint="mean of the last 7 days" />
            <StatTile label="Chronic load" value={data.summary.chronic} hint="mean of the last 28 days" />
            <StatTile label="Sessions, 7 days" value={data.summary.sessionsLast7Days} />
            <StatTile
              label="Last session"
              value={data.summary.lastSessionDate ? formatShortDate(data.summary.lastSessionDate) : '—'}
            />
          </div>
          <Card title="Profile" actions={<RiskBadge level={data.summary.risk} />}>
            <AthleteProfileCard athlete={data.athlete} />
          </Card>
        </>
      )}
    </AsyncView>
  );
}
