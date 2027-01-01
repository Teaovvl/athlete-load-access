/**
 * Athlete detail loaded by the URL parameter :athleteId.
 * Opening another athlete (a link, Back/Forward, the "next" button) aborts the
 * request of the previous one; a response that still arrives for an older
 * request is ignored thanks to the requestId check.
 */
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { isAbortError, toErrorInfo, type ApiErrorInfo } from '@/core/api/httpClient';
import type { AthleteDetail } from '@/core/domain/types';
import type { AsyncStatus } from '@/shared/types/async';
import { athletesApi } from '../api/athletesApi';

export const DETAIL_TTL_MS = 60_000;

export interface AthleteDetailEntry {
  status: AsyncStatus;
  data: AthleteDetail | null;
  error: string | null;
  errorStatus: number | null;
  requestId: string | null;
  fetchedAt: number | null;
}

export interface AthleteDetailState {
  byId: Record<string, AthleteDetailEntry>;
}

const initialState: AthleteDetailState = { byId: {} };

const emptyEntry: AthleteDetailEntry = {
  status: 'idle',
  data: null,
  error: null,
  errorStatus: null,
  requestId: null,
  fetchedAt: null,
};

export const fetchAthleteDetail = createAsyncThunk<
  { data: AthleteDetail; fetchedAt: number },
  { athleteId: string; force?: boolean },
  { state: { athleteDetail: AthleteDetailState }; rejectValue: ApiErrorInfo }
>(
  'athletes/fetchDetail',
  async ({ athleteId }, { signal, rejectWithValue }) => {
    try {
      return { data: await athletesApi.getById(athleteId, signal), fetchedAt: Date.now() };
    } catch (error) {
      if (isAbortError(error)) throw error;
      return rejectWithValue(toErrorInfo(error));
    }
  },
  {
    // No request at all when fresh data is already in the store
    // (e.g. coming back to an athlete within a minute).
    condition: ({ athleteId, force }, { getState }) => {
      if (force) return true;
      const entry = getState().athleteDetail.byId[athleteId];
      return !(entry?.status === 'succeeded' && entry.fetchedAt && Date.now() - entry.fetchedAt < DETAIL_TTL_MS);
    },
  },
);

const athleteDetailSlice = createSlice({
  name: 'athleteDetail',
  initialState,
  reducers: {
    invalidateAthleteDetails: (state) => {
      state.byId = {};
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchAthleteDetail.pending, (state, action) => {
        const { athleteId } = action.meta.arg;
        const previous = state.byId[athleteId] ?? emptyEntry;
        state.byId[athleteId] = {
          ...previous,
          status: 'loading',
          error: null,
          errorStatus: null,
          requestId: action.meta.requestId,
        };
      })
      .addCase(fetchAthleteDetail.fulfilled, (state, action) => {
        const entry = state.byId[action.meta.arg.athleteId];
        if (!entry || entry.requestId !== action.meta.requestId) return; // stale
        entry.status = 'succeeded';
        entry.data = action.payload.data;
        entry.fetchedAt = action.payload.fetchedAt;
        entry.requestId = null;
      })
      .addCase(fetchAthleteDetail.rejected, (state, action) => {
        const entry = state.byId[action.meta.arg.athleteId];
        if (!entry || entry.requestId !== action.meta.requestId) return; // stale
        entry.requestId = null;
        if (action.meta.aborted) {
          entry.status = entry.data ? 'succeeded' : 'idle';
          return;
        }
        entry.status = 'failed';
        entry.error = action.payload?.message ?? action.error.message ?? 'Could not load the athlete';
        entry.errorStatus = action.payload?.status ?? null;
      });
  },
});

export const { invalidateAthleteDetails } = athleteDetailSlice.actions;

export const selectAthleteDetailEntry = (state: { athleteDetail: AthleteDetailState }, athleteId: string) =>
  state.athleteDetail.byId[athleteId] ?? emptyEntry;

export default athleteDetailSlice.reducer;
