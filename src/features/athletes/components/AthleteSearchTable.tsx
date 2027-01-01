import { Link, useLocation } from 'react-router-dom';
import type { AthleteSearchItem } from '@/core/domain/types';
import { formatShortDate } from '@/shared/lib/dates';
import { EmptyState, RiskBadge } from '@/shared/ui';

interface AthleteSearchTableProps {
  items: AthleteSearchItem[];
  dimmed: boolean;
}

export function AthleteSearchTable({ items, dimmed }: AthleteSearchTableProps) {
  const location = useLocation();
  if (items.length === 0) return <EmptyState message="No athletes match the search." />;
  // The list address (with its query string) travels to the detail page,
  // so "Back to the list" restores exactly this search.
  const from = location.pathname + location.search;
  return (
    <table className={`table ${dimmed ? 'table--dimmed' : ''}`} aria-busy={dimmed}>
      <thead>
        <tr>
          <th>#</th>
          <th>Name</th>
          <th>Position</th>
          <th className="num">Age</th>
          <th className="num">ACWR</th>
          <th>Risk</th>
          <th className="num">Sessions, 7 d</th>
          <th>Last session</th>
        </tr>
      </thead>
      <tbody>
        {items.map((a) => (
          <tr key={a.id}>
            <td>{a.number}</td>
            <td>
              <Link to={`/athletes/${a.id}`} state={{ from }}>
                {a.name}
              </Link>
            </td>
            <td>{a.position}</td>
            <td className="num">{a.age}</td>
            <td className="num">{a.acwr?.toFixed(2) ?? '—'}</td>
            <td>
              <RiskBadge level={a.risk} />
            </td>
            <td className="num">{a.sessionsLast7Days}</td>
            <td>{a.lastSessionDate ? formatShortDate(a.lastSessionDate) : '—'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
