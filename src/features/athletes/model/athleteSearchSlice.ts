/**
 * Reactive athlete search (Assignment 3, Task 1).
 *
 * Data flow:  input -> debounce (300 ms) -> URL ?q=... -> useAthleteSearch()
 *             -> dispatch(searchAthletes(query)) -> GET /api/athletes/search
 *
 * The slice solves the classic problems of "search as you type":
 * - redundant requests: the same query is answered from a 60-second cache;
 * - race conditions: every request has a requestId; only the response of the
 *   latest request may change what is shown, older responses are ignored
 *   (the Redux Toolkit equivalent of RxJS switchMap);
 * - wasted work: the hook aborts the previous request with AbortController
 *   (promise.abort()), so the browser really cancels it.
 */
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { isAbortError, toErrorInfo, type ApiErrorInfo } from '@/core/api/httpClient';
import type { AthleteSearchItem } from '@/core/domain/types';
import type { AsyncStatus } from '@/shared/types/async';
import { athletesApi } from '../api/athletesApi';
import { queryKey, type AthleteQuery } from '../lib/searchQuery';

export const SEARCH_CACHE_TTL_MS = 60_000;

interface CachedResult {
  items: AthleteSearchItem[];
  total: number;
  fetchedAt: number;
}

export type RequestOutcome = 'sent' | 'cache' | 'done' | 'aborted' | 'stale' | 'failed';

export interface RequestLogEntry {
  requestId: string;
  key: string;
  outcome: RequestOutcome;
}

export interface SearchStats {
  /** searchAthletes was dispatched */
  requested: number;
  /** a request actually went to the server */
  sent: number;
  /** answered from the cache, no request */
  fromCache: number;
  /** cancelled by AbortController before the answer came */
  aborted: number;
  /** the answer came, but a newer query was already active: ignored */
  stale: number;
  failed: number;
}

export interface AthleteSearchState {
  /** Key of the query whose result is (or will be) displayed. */
  key: string | null;
  status: AsyncStatus;
  error: string | null;
  errorStatus: number | null;
  items: AthleteSearchItem[];
  total: number;
  currentRequestId: string | null;
  cache: Record<string, CachedResult>;
  stats: SearchStats;
  log: RequestLogEntry[];
}

const emptyStats: SearchStats = { requested: 0, sent: 0, fromCache: 0, aborted: 0, stale: 0, failed: 0 };

export const initialSearchState: AthleteSearchState = {
  key: null,
  status: 'idle',
  error: null,
  errorStatus: null,
  items: [],
  total: 0,
  currentRequestId: null,
  cache: {},
  stats: emptyStats,
  log: [],
};

type SearchRoot = { athleteSearch: AthleteSearchState };

function freshCache(state: AthleteSearchState, key: string, now = Date.now()): CachedResult | null {
  const cached = state.cache[key];
  return cached && now - cached.fetchedAt < SEARCH_CACHE_TTL_MS ? cached : null;
}

export const searchAthletes = createAsyncThunk<
  CachedResult & { fromCache: boolean },
  AthleteQuery,
  { state: SearchRoot; rejectValue: ApiErrorInfo; pendingMeta: { key: string; fromCache: boolean } }
>(
  'athletes/search',
  async (query, { signal, getState, rejectWithValue }) => {
    const cached = freshCache(getState().athleteSearch, queryKey(query));
    if (cached) return { ...cached, fromCache: true };
    try {
      // `signal` is aborted by promise.abort(); fetch() then stops the request.
      const response = await athletesApi.search(query, signal);
      return { items: response.items, total: response.total, fetchedAt: Date.now(), fromCache: false };
    } catch (error) {
      if (isAbortError(error)) throw error;
      return rejectWithValue(toErrorInfo(error));
    }
  },
  {
    // The pending action already knows whether the cache will answer, so the
    // reducer can show cached results at once, without a loading flash.
    getPendingMeta: ({ arg }, { getState }) => {
      const key = queryKey(arg);
      return { key, fromCache: freshCache(getState().athleteSearch, key) !== null };
    },
  },
);

function pushLog(state: AthleteSearchState, entry: RequestLogEntry) {
  state.log.unshift(entry);
  if (state.log.length > 8) state.log.pop();
}

const athleteSearchSlice = createSlice({
  name: 'athleteSearch',
  initialState: initialSearchState,
  reducers: {
    /** Workload figures changed (e.g. a new session): cached answers are outdated. */
    invalidateSearchCache: (state) => {
      state.cache = {};
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(searchAthletes.pending, (state, action) => {
        const { requestId, key, fromCache } = action.meta;
        state.stats.requested += 1;
        // From now on only this request may update the result.
        state.currentRequestId = requestId;
        state.key = key;
        state.error = null;
        state.errorStatus = null;
        const cached = state.cache[key];
        if (fromCache && cached) {
          state.stats.fromCache += 1;
          state.status = 'succeeded';
          state.items = cached.items;
          state.total = cached.total;
          pushLog(state, { requestId, key, outcome: 'cache' });
        } else {
          state.stats.sent += 1;
          // Previous items stay visible (dimmed) while the new answer loads.
          state.status = 'loading';
          pushLog(state, { requestId, key, outcome: 'sent' });
        }
      })
      .addCase(searchAthletes.fulfilled, (state, action) => {
        const { requestId } = action.meta;
        const key = queryKey(action.meta.arg);
        const { fromCache, ...result } = action.payload;
        if (!fromCache) state.cache[key] = result;
        if (requestId !== state.currentRequestId) {
          // A newer query started after this one: its answer must not
          // overwrite the newer result (race condition protection).
          state.stats.stale += 1;
          pushLog(state, { requestId, key, outcome: 'stale' });
          return;
        }
        if (fromCache) return; // already applied in `pending`
        state.status = 'succeeded';
        state.items = result.items;
        state.total = result.total;
        pushLog(state, { requestId, key, outcome: 'done' });
      })
      .addCase(searchAthletes.rejected, (state, action) => {
        const { requestId, aborted } = action.meta;
        const key = queryKey(action.meta.arg);
        const isCurrent = requestId === state.currentRequestId;
        if (aborted) {
          state.stats.aborted += 1;
          pushLog(state, { requestId, key, outcome: 'aborted' });
          // Aborted because the page was closed: nothing is loading any more.
          if (isCurrent) {
            state.currentRequestId = null;
            state.status = state.items.length > 0 ? 'succeeded' : 'idle';
          }
          return;
        }
        if (!isCurrent) {
          state.stats.stale += 1;
          pushLog(state, { requestId, key, outcome: 'stale' });
          return;
        }
        state.stats.failed += 1;
        state.status = 'failed';
        state.error = action.payload?.message ?? action.error.message ?? 'Search failed';
        state.errorStatus = action.payload?.status ?? null;
        pushLog(state, { requestId, key, outcome: 'failed' });
      });
  },
  selectors: {
    selectSearchItems: (state) => state.items,
    selectSearchTotal: (state) => state.total,
    selectSearchStatus: (state) => state.status,
    selectSearchError: (state) => state.error,
    selectSearchErrorStatus: (state) => state.errorStatus,
    selectSearchKey: (state) => state.key,
    selectSearchStats: (state) => state.stats,
    selectSearchLog: (state) => state.log,
  },
});

export const { invalidateSearchCache } = athleteSearchSlice.actions;
export const {
  selectSearchItems,
  selectSearchTotal,
  selectSearchStatus,
  selectSearchError,
  selectSearchErrorStatus,
  selectSearchKey,
  selectSearchStats,
  selectSearchLog,
} = athleteSearchSlice.selectors;
export default athleteSearchSlice.reducer;
