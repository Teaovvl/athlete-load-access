import { Link, useLocation, useNavigate } from 'react-router-dom';
import { hasPermission } from '@/core/auth/permissions';
import type { User } from '@/core/domain/types';
import { PageHeader, RiskBadge } from '@/shared/ui';
import { useLoadAthleteDetail } from '../hooks/useAthleteDetail';
import { useAthletes } from '../hooks/useAthletes';

interface AthleteHeaderContainerProps {
  athleteId: string;
  user: User;
}

/**
 * Header of the athlete layout route. It owns the request for the athlete
 * (useLoadAthleteDetail), so switching between the nested tabs does not
 * reload anything, while switching the athlete cancels the previous request.
 */
export function AthleteHeaderContainer({ athleteId, user }: AthleteHeaderContainerProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { data, status } = useLoadAthleteDetail(athleteId);
  const { athletes: roster } = useAthletes();
  const isStaff = hasPermission(user, 'athletes:list');

  // "Back" keeps the search the user came from (passed in location.state).
  const from = (location.state as { from?: string } | null)?.from ?? '/athletes';
  const index = roster.findIndex((a) => a.id === athleteId);
  const go = (delta: number) => {
    const next = roster[(index + delta + roster.length) % roster.length];
    // The nested tab (overview / load / sessions) is kept when the athlete changes.
    const tab = location.pathname.split('/')[3] ?? '';
    navigate(`/athletes/${next.id}${tab ? `/${tab}` : ''}`, { state: { from } });
  };

  return (
    <>
      {isStaff && (
        <div className="athlete-nav">
          <Link to={from} className="back-link">
            ← Back to the list
          </Link>
          {roster.length > 1 && index >= 0 && (
            <div className="athlete-nav__buttons">
              <button type="button" className="button button--secondary" onClick={() => go(-1)}>
                ← Previous
              </button>
              <button type="button" className="button button--secondary" onClick={() => go(1)}>
                Next →
              </button>
            </div>
          )}
        </div>
      )}
      <PageHeader
        title={data ? `${data.athlete.number}. ${data.athlete.name}` : status === 'failed' ? 'Athlete' : 'Loading…'}
        subtitle={data ? `${data.athlete.position} · individual workload profile` : undefined}
        actions={data ? <RiskBadge level={data.summary.risk} /> : undefined}
      />
    </>
  );
}
