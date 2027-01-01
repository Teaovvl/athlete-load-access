import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { isAbortError, toErrorInfo, type ApiErrorInfo } from '@/core/api/httpClient';
import type { AuditEvent, User, UserRole } from '@/core/domain/types';
import type { AsyncStatus } from '@/shared/types/async';
import { adminApi, type UsersQuery } from '../api/adminApi';

export interface AdminState {
  users: User[];
  usersStatus: AsyncStatus;
  usersError: string | null;
  usersRequestId: string | null;
  /** role update per user id */
  saving: Record<string, { status: AsyncStatus; error: string | null }>;
  audit: AuditEvent[];
  auditStatus: AsyncStatus;
  auditError: string | null;
}

const initialState: AdminState = {
  users: [],
  usersStatus: 'idle',
  usersError: null,
  usersRequestId: null,
  saving: {},
  audit: [],
  auditStatus: 'idle',
  auditError: null,
};

type Config = { rejectValue: ApiErrorInfo };

const withAbort =
  <A, R>(call: (arg: A, signal: AbortSignal) => Promise<R>) =>
  async (arg: A, { signal, rejectWithValue }: { signal: AbortSignal; rejectWithValue: (v: ApiErrorInfo) => unknown }) => {
    try {
      return await call(arg, signal);
    } catch (error) {
      if (isAbortError(error)) throw error;
      return rejectWithValue(toErrorInfo(error)) as never;
    }
  };

export const fetchUsers = createAsyncThunk<User[], UsersQuery, Config>(
  'admin/fetchUsers',
  withAbort((query: UsersQuery, signal) => adminApi.getUsers(query, signal)),
);

export const updateUserRole = createAsyncThunk<User, { userId: string; role: UserRole }, Config>(
  'admin/updateUserRole',
  withAbort(({ userId, role }: { userId: string; role: UserRole }) => adminApi.updateRole(userId, role)),
);

export const fetchAudit = createAsyncThunk<AuditEvent[], void, Config>(
  'admin/fetchAudit',
  withAbort((_: void, signal) => adminApi.getAudit(signal)),
);

const adminSlice = createSlice({
  name: 'admin',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchUsers.pending, (state, action) => {
        state.usersStatus = 'loading';
        state.usersError = null;
        state.usersRequestId = action.meta.requestId;
      })
      .addCase(fetchUsers.fulfilled, (state, action) => {
        if (state.usersRequestId !== action.meta.requestId) return;
        state.usersStatus = 'succeeded';
        state.users = action.payload;
      })
      .addCase(fetchUsers.rejected, (state, action) => {
        if (state.usersRequestId !== action.meta.requestId) return;
        if (action.meta.aborted) {
          state.usersStatus = state.users.length ? 'succeeded' : 'idle';
          return;
        }
        state.usersStatus = 'failed';
        state.usersError = action.payload?.message ?? action.error.message ?? 'Could not load users';
      })
      .addCase(updateUserRole.pending, (state, action) => {
        state.saving[action.meta.arg.userId] = { status: 'loading', error: null };
      })
      .addCase(updateUserRole.fulfilled, (state, action) => {
        state.saving[action.meta.arg.userId] = { status: 'succeeded', error: null };
        state.users = state.users.map((u) => (u.id === action.payload.id ? action.payload : u));
      })
      .addCase(updateUserRole.rejected, (state, action) => {
        state.saving[action.meta.arg.userId] = {
          status: 'failed',
          error: action.payload?.message ?? action.error.message ?? 'Could not change the role',
        };
      })
      .addCase(fetchAudit.pending, (state) => {
        state.auditStatus = 'loading';
        state.auditError = null;
      })
      .addCase(fetchAudit.fulfilled, (state, action) => {
        state.auditStatus = 'succeeded';
        state.audit = action.payload;
      })
      .addCase(fetchAudit.rejected, (state, action) => {
        if (action.meta.aborted) return;
        state.auditStatus = 'failed';
        state.auditError = action.payload?.message ?? action.error.message ?? 'Could not load the audit log';
      });
  },
  selectors: {
    selectAdmin: (state) => state,
  },
});

export const { selectAdmin } = adminSlice.selectors;
export default adminSlice.reducer;
