import { httpClient, toQueryString } from '@/core/api/httpClient';
import type { Athlete, AthleteDetail, AthleteSearchResponse } from '@/core/domain/types';
import type { AthleteQuery } from '../lib/searchQuery';

export const athletesApi = {
  getAll: () => httpClient.get<Athlete[]>('/athletes'),
  /** The signal lets the caller cancel a request that is no longer needed. */
  search: (query: AthleteQuery, signal?: AbortSignal) =>
    httpClient.get<AthleteSearchResponse>(
      `/athletes/search${toQueryString({ q: query.q.trim(), position: query.position, risk: query.risk, sort: query.sort })}`,
      signal,
    ),
  getById: (athleteId: string, signal?: AbortSignal) =>
    httpClient.get<AthleteDetail>(`/athletes/${encodeURIComponent(athleteId)}`, signal),
};
