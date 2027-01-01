/**
 * Session detail loaded by the URL parameter :sessionId (same pattern as the
 * athlete detail: abort on parameter change, requestId check for stale answers).
 */
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { isAbortError, toErrorInfo, type ApiErrorInfo } from '@/core/api/httpClient';
import type { SessionDetail } from '@/core/domain/types';
import type { AsyncStatus } from '@/shared/types/async';
import { sessionsApi } from '../api/sessionsApi';

export interface SessionDetailState {
  sessionId: string | null;
  status: AsyncStatus;
  data: SessionDetail | null;
  error: string | null;
  errorStatus: number | null;
  requestId: string | null;
}

const initialState: SessionDetailState = {
  sessionId: null,
  status: 'idle',
  data: null,
  error: null,
  errorStatus: null,
  requestId: null,
};

export const fetchSessionDetail = createAsyncThunk<SessionDetail, string, { rejectValue: ApiErrorInfo }>(
  'sessions/fetchDetail',
  async (sessionId, { signal, rejectWithValue }) => {
    try {
      return await sessionsApi.getById(sessionId, signal);
    } catch (error) {
      if (isAbortError(error)) throw error;
      return rejectWithValue(toErrorInfo(error));
    }
  },
);

const sessionDetailSlice = createSlice({
  name: 'sessionDetail',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchSessionDetail.pending, (state, action) => {
        if (state.sessionId !== action.meta.arg) state.data = null;
        state.sessionId = action.meta.arg;
        state.status = 'loading';
        state.error = null;
        state.errorStatus = null;
        state.requestId = action.meta.requestId;
      })
      .addCase(fetchSessionDetail.fulfilled, (state, action) => {
        if (state.requestId !== action.meta.requestId) return;
        state.status = 'succeeded';
        state.data = action.payload;
        state.requestId = null;
      })
      .addCase(fetchSessionDetail.rejected, (state, action) => {
        if (state.requestId !== action.meta.requestId) return;
        state.requestId = null;
        if (action.meta.aborted) {
          state.status = 'idle';
          return;
        }
        state.status = 'failed';
        state.error = action.payload?.message ?? action.error.message ?? 'Could not load the session';
        state.errorStatus = action.payload?.status ?? null;
      });
  },
  selectors: {
    selectSessionDetail: (state) => state,
  },
});

export const { selectSessionDetail } = sessionDetailSlice.selectors;
export default sessionDetailSlice.reducer;
