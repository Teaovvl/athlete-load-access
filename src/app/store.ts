import { combineReducers, configureStore } from '@reduxjs/toolkit';
import { apiConfig } from '@/core/api/apiConfig';
import { localStore, STORAGE_KEYS } from '@/core/storage/localStore';
import { alertsReducer, initialAlertsState } from '@/features/alerts';
import { adminReducer } from '@/features/admin';
import { athleteDetailReducer, athleteSearchReducer, athletesReducer } from '@/features/athletes';
import { authReducer, initialAuthState, logout } from '@/features/auth';
import { sensorLogReducer } from '@/features/sensorLog';
import { sessionDetailReducer, sessionsReducer } from '@/features/sessions';
import { initialSettingsState, settingsReducer, type SettingsState } from '@/features/settings';
import { workloadReducer } from '@/features/workload';
import { listenerMiddleware } from './listeners';

/** Global state = one slice per feature. */
const featureReducers = combineReducers({
  auth: authReducer,
  athletes: athletesReducer,
  athleteSearch: athleteSearchReducer,
  athleteDetail: athleteDetailReducer,
  sessions: sessionsReducer,
  sessionDetail: sessionDetailReducer,
  workload: workloadReducer,
  settings: settingsReducer,
  alerts: alertsReducer,
  sensorLog: sensorLogReducer,
  admin: adminReducer,
});

export type RootState = ReturnType<typeof featureReducers>;

/**
 * On logout, all user data is cleared; device-level settings are kept.
 * This matters for access control: cached answers of one role (e.g. the
 * search cache of a manager) must never be shown to the next user.
 */
const rootReducer: typeof featureReducers = (state, action) => {
  if (logout.match(action) && state) {
    return featureReducers({ settings: state.settings }, action);
  }
  return featureReducers(state, action);
};

function loadPersistedState(): Partial<RootState> {
  const token = localStore.get<string | null>(STORAGE_KEYS.token, null);
  const settings = localStore.get<Partial<SettingsState>>(STORAGE_KEYS.settings, {});
  apiConfig.authToken = token;
  apiConfig.simulateErrors = settings.simulateApiErrors ?? false;
  return {
    auth: { ...initialAuthState, token },
    settings: { ...initialSettingsState, ...settings },
    alerts: { ...initialAlertsState, dismissed: localStore.get(STORAGE_KEYS.dismissedAlerts, []) },
  };
}

export function createAppStore(preloadedState: Partial<RootState> = loadPersistedState()) {
  return configureStore({
    reducer: rootReducer,
    preloadedState,
    middleware: (getDefault) =>
      getDefault({
        // The sensor log holds ~10,000 records: the development-only checks
        // would walk through all of them after every action.
        immutableCheck: { ignoredPaths: ['sensorLog.entries'] },
        serializableCheck: { ignoredPaths: ['sensorLog.entries'] },
      }).prepend(listenerMiddleware.middleware),
  });
}

export const store = createAppStore();

export type AppStore = ReturnType<typeof createAppStore>;
export type AppDispatch = AppStore['dispatch'];
