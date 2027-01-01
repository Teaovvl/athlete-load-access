import { configureStore } from '@reduxjs/toolkit';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AthleteSearchResponse } from '@/core/domain/types';
import { ApiError } from '@/core/api/httpClient';
import { DEFAULT_QUERY, type AthleteQuery } from '../lib/searchQuery';
import reducer, { searchAthletes } from './athleteSearchSlice';

/**
 * The API is replaced by promises the test resolves by hand, so the order in
 * which the "server" answers can be chosen freely.
 */
const pending = new Map<string, { resolve: (r: AthleteSearchResponse) => void; reject: (e: unknown) => void; signal?: AbortSignal }>();

vi.mock('../api/athletesApi', () => ({
  athletesApi: {
    search: (query: AthleteQuery, signal?: AbortSignal) =>
      new Promise<AthleteSearchResponse>((resolve, reject) => {
        pending.set(query.q, { resolve, reject, signal });
        signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
      }),
  },
}));

const answer = (name: string): AthleteSearchResponse => ({
  items: [{ id: name, name, number: 1, position: 'Defender', age: 20, massKg: 80, maxHr: 195, acwr: 1, risk: 'optimal', acute: 1, chronic: 1, sessionsLast7Days: 1, lastSessionDate: null }],
  total: 1,
  serverTime: '',
});

const q = (text: string): AthleteQuery => ({ ...DEFAULT_QUERY, q: text });
const makeStore = () => configureStore({ reducer: { athleteSearch: reducer } });
const flush = () => new Promise((r) => setTimeout(r, 0));

afterEach(() => pending.clear());

describe('athlete search: race conditions and redundant requests', () => {
  it('ignores a slow answer of an older query (switchMap behaviour)', async () => {
    const store = makeStore();
    const first = store.dispatch(searchAthletes(q('ma')));
    const second = store.dispatch(searchAthletes(q('mason')));

    // The server answers the NEWER query first and the OLDER one later.
    pending.get('mason')!.resolve(answer('Mason Silva'));
    await second;
    pending.get('ma')!.resolve(answer('Many results'));
    await first;

    const state = store.getState().athleteSearch;
    expect(state.items.map((a) => a.name)).toEqual(['Mason Silva']);
    expect(state.key).toBe('q=mason');
    expect(state.stats.stale).toBe(1);
    // The late answer is not lost: it is kept in the cache for later.
    expect(state.cache['q=ma']).toBeDefined();
  });

  it('really cancels the previous request with AbortController', async () => {
    const store = makeStore();
    const first = store.dispatch(searchAthletes(q('ma')));
    store.dispatch(searchAthletes(q('mas')));
    first.abort();
    await first;
    expect(pending.get('ma')!.signal?.aborted).toBe(true);
    expect(store.getState().athleteSearch.stats.aborted).toBe(1);
    // The cancelled request does not turn the page into an error.
    expect(store.getState().athleteSearch.status).toBe('loading');
  });

  it('answers a repeated query from the cache without a request', async () => {
    const store = makeStore();
    const first = store.dispatch(searchAthletes(q('liam')));
    pending.get('liam')!.resolve(answer('Liam Carter'));
    await first;
    pending.clear();

    await store.dispatch(searchAthletes(q('  LIAM ')));
    const state = store.getState().athleteSearch;
    expect(pending.size).toBe(0); // no second request
    expect(state.stats).toMatchObject({ requested: 2, sent: 1, fromCache: 1 });
    expect(state.items[0].name).toBe('Liam Carter');
  });

  it('shows cached results synchronously, without a loading state', () => {
    const store = makeStore();
    store.dispatch({
      type: searchAthletes.fulfilled.type,
      payload: { items: answer('Cached').items, total: 1, fetchedAt: Date.now(), fromCache: false },
      meta: { requestId: 'old', arg: q('x'), requestStatus: 'fulfilled' },
    });
    void store.dispatch(searchAthletes(q('x')));
    expect(store.getState().athleteSearch.status).toBe('succeeded');
  });

  it('stores a readable error for HTTP failures (catchError)', async () => {
    const store = makeStore();
    const request = store.dispatch(searchAthletes(q('err')));
    await flush();
    pending.get('err')!.reject(new ApiError('Simulated server error', 500));
    await request;
    const state = store.getState().athleteSearch;
    expect(state.status).toBe('failed');
    expect(state.error).toBe('Simulated server error');
    expect(state.errorStatus).toBe(500);
  });

  it('turns HTTP 403 into a permission message', async () => {
    const store = makeStore();
    const request = store.dispatch(searchAthletes(q('forbidden')));
    await flush();
    pending.get('forbidden')!.reject(new ApiError('Access denied', 403));
    await request;
    expect(store.getState().athleteSearch.error).toBe('You do not have permission to see this data.');
  });
});
