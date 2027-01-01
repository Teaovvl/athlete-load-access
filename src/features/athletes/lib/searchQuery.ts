import type { Position, RiskLevel } from '@/core/domain/types';

/**
 * Search query of the athlete directory.
 * The URL query string is its single source of truth:
 *   /athletes?q=sil&position=Defender&risk=high&sort=acwr
 * so a search can be bookmarked, shared, restored by Back/Forward and
 * survives a page reload.
 */
export interface AthleteQuery {
  q: string;
  position: Position | '';
  risk: RiskLevel | '';
  sort: AthleteSort;
}

export type AthleteSort = 'number' | 'name' | 'acwr' | 'age';

export const POSITIONS: Position[] = ['Goalkeeper', 'Defender', 'Midfielder', 'Forward'];
export const RISKS: RiskLevel[] = ['high', 'elevated', 'optimal', 'low'];
export const SORTS: AthleteSort[] = ['number', 'name', 'acwr', 'age'];

export const DEFAULT_QUERY: AthleteQuery = { q: '', position: '', risk: '', sort: 'number' };

const pick = <T extends string>(value: string | null, allowed: readonly T[], fallback: T): T =>
  value !== null && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;

/** URL -> query. Unknown values are ignored instead of breaking the page. */
export function parseAthleteQuery(params: URLSearchParams): AthleteQuery {
  return {
    q: params.get('q') ?? '',
    position: pick<Position | ''>(params.get('position'), POSITIONS, ''),
    risk: pick<RiskLevel | ''>(params.get('risk'), RISKS, ''),
    sort: pick(params.get('sort'), SORTS, 'number'),
  };
}

/** Query -> URL. Default values are left out to keep the address short. */
export function toSearchParams(query: AthleteQuery): URLSearchParams {
  const params = new URLSearchParams();
  if (query.q) params.set('q', query.q);
  if (query.position) params.set('position', query.position);
  if (query.risk) params.set('risk', query.risk);
  if (query.sort !== DEFAULT_QUERY.sort) params.set('sort', query.sort);
  return params;
}

/**
 * Canonical key of a query: two queries that give the same server answer
 * ("Sil", " sil ") have the same key. Used for the cache, for
 * distinct-until-changed and for telling stale responses apart.
 */
export function queryKey(query: AthleteQuery): string {
  return toSearchParams({ ...query, q: query.q.trim().toLowerCase() }).toString();
}

export function queryFromKey(key: string): AthleteQuery {
  return parseAthleteQuery(new URLSearchParams(key));
}
