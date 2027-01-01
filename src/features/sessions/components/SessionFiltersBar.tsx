import type { SessionType } from '@/core/domain/types';
import { SESSION_PERIODS, SESSION_TYPES, type SessionFilters } from '../lib/sessionFilters';

const PERIOD_LABELS = { '7': 'Last 7 days', '28': 'Last 28 days', all: 'All time' } as const;

interface SessionFiltersBarProps {
  filters: SessionFilters;
  count: number;
  onChange: (patch: Partial<SessionFilters>) => void;
}

export function SessionFiltersBar({ filters, count, onChange }: SessionFiltersBarProps) {
  return (
    <div className="filters">
      <select
        value={filters.type}
        onChange={(e) => onChange({ type: e.target.value as SessionType | '' })}
        aria-label="Filter by session type"
      >
        <option value="">All types</option>
        {SESSION_TYPES.map((t) => (
          <option key={t} value={t}>
            {t}
          </option>
        ))}
      </select>
      <div className="segmented" role="group" aria-label="Period">
        {SESSION_PERIODS.map((p) => (
          <button
            key={p}
            type="button"
            className={`segmented__item ${filters.period === p ? 'is-active' : ''}`}
            aria-pressed={filters.period === p}
            onClick={() => onChange({ period: p })}
          >
            {PERIOD_LABELS[p]}
          </button>
        ))}
      </div>
      <span className="filters__count">{count} sessions</span>
    </div>
  );
}
