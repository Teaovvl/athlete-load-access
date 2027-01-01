import type { Session, SessionType } from '@/core/domain/types';
import { addDays, todayISO } from '@/shared/lib/dates';

/** Filters of the session history, stored in the URL: /sessions?type=match&period=28 */
export interface SessionFilters {
  type: SessionType | '';
  period: '7' | '28' | 'all';
}

const TYPES: SessionType[] = ['training', 'match', 'recovery'];
const PERIODS: SessionFilters['period'][] = ['7', '28', 'all'];

export function parseSessionFilters(params: URLSearchParams): SessionFilters {
  const type = params.get('type') as SessionType | null;
  const period = params.get('period') as SessionFilters['period'] | null;
  return {
    type: type && TYPES.includes(type) ? type : '',
    period: period && PERIODS.includes(period) ? period : 'all',
  };
}

export function applySessionFilters(sessions: Session[], filters: SessionFilters): Session[] {
  const from = filters.period === 'all' ? null : addDays(todayISO(), -(Number(filters.period) - 1));
  return sessions.filter((s) => (!filters.type || s.type === filters.type) && (!from || s.date >= from));
}

export { TYPES as SESSION_TYPES, PERIODS as SESSION_PERIODS };
