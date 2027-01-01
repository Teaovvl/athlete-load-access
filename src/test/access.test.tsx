// @vitest-environment jsdom
/**
 * Unauthorized access scenarios (Assignment 3, Task 3).
 * The real route tree, the real store and the real mock API (MSW running in
 * Node) are used; only the browser is simulated by jsdom.
 */
import { act, cleanup, render, screen } from '@testing-library/react';
import { setupServer } from 'msw/node';
import { Suspense } from 'react';
import { Provider } from 'react-redux';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { routes } from '@/app/routes';
import { createAppStore } from '@/app/store';
import { apiConfig } from '@/core/api/apiConfig';
import { ApiError, httpClient } from '@/core/api/httpClient';
import type { User } from '@/core/domain/types';
import { initialAuthState } from '@/features/auth';
import { initialSettingsState } from '@/features/settings';
import { users } from '@/mocks/db';
import { auditLog, handlers } from '@/mocks/handlers';

const server = setupServer(...handlers);

beforeAll(() => {
  apiConfig.baseUrl = `${window.location.origin}/api`;
  window.scrollTo = () => {};
  server.listen({ onUnhandledRequest: 'error' });
});
afterEach(() => {
  cleanup();
  apiConfig.authToken = null;
});
afterAll(() => server.close());

const account = (id: string): User => {
  const { password: _omit, ...user } = users.find((u) => u.id === id)!;
  void _omit;
  return user;
};
const ADMIN = 'u1';
const MANAGER = 'u2';
const ATHLETE = 'u4'; // Mason Silva, athlete a4

/** Renders the app at `path`, signed in as `userId` (or as a guest). */
function renderAt(path: string, userId?: string) {
  const token = userId ? `mock-token-${userId}` : null;
  apiConfig.authToken = token;
  const store = createAppStore({
    auth: { ...initialAuthState, token, user: userId ? account(userId) : null, restoreStatus: 'succeeded' },
    settings: initialSettingsState,
  });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <Provider store={store}>
      <Suspense fallback={null}>
        <RouterProvider router={router} />
      </Suspense>
    </Provider>,
  );
  return { router, store };
}

const denied = () => screen.findByRole('heading', { name: 'Access denied' }, { timeout: 4000 });

describe('route guards: guest', () => {
  it('redirects a guest from a protected page to the login page and remembers the address', async () => {
    const { router } = renderAt('/admin/users?role=manager');
    expect(await screen.findByRole('button', { name: 'Sign in' })).toBeTruthy();
    expect(router.state.location.pathname).toBe('/login');
    expect(router.state.location.state).toEqual({ from: '/admin/users?role=manager' });
  });
});

describe('route guards: regular user (athlete)', () => {
  it.each([
    ['/athletes', 'athlete directory'],
    ['/athletes/a1', 'profile of another athlete'],
    ['/athletes/a1/load', 'nested tab of another athlete'],
    ['/admin/users', 'administration'],
    ['/sensor-log', 'raw sensor data'],
    ['/sessions/new', 'creating a session'],
    ['/settings/system', 'system settings'],
  ])('denies %s (%s)', async (path) => {
    renderAt(path, ATHLETE);
    expect(await denied()).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Administration' })).toBeNull();
  });

  it('opens the own athlete profile', async () => {
    renderAt('/athletes/a4', ATHLETE);
    expect(await screen.findByRole('heading', { name: '4. Mason Silva' }, { timeout: 4000 })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Access denied' })).toBeNull();
  });

  it('sends "/" to the own profile instead of the team dashboard', async () => {
    const { router } = renderAt('/', ATHLETE);
    await screen.findByRole('heading', { name: '4. Mason Silva' }, { timeout: 4000 });
    expect(router.state.location.pathname).toBe('/athletes/a4');
  });

  it('reports refused pages to the server audit log', async () => {
    renderAt('/admin/audit', ATHLETE);
    await denied();
    await act(() => new Promise((r) => setTimeout(r, 100)));
    expect(auditLog.some((e) => e.type === 'route-denied' && e.userId === ATHLETE && e.detail.startsWith('/admin/audit'))).toBe(true);
  });
});

describe('route guards: manager', () => {
  it.each(['/admin/users', '/admin/audit', '/settings/system'])('denies %s', async (path) => {
    renderAt(path, MANAGER);
    expect(await denied()).toBeTruthy();
  });

  it('opens the athlete directory with filters from the URL', async () => {
    renderAt('/athletes?position=Goalkeeper', MANAGER);
    expect(await screen.findByRole('link', { name: 'Liam Carter' }, { timeout: 4000 })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Mason Silva' })).toBeNull(); // a defender
  });

  it('may create sessions', async () => {
    renderAt('/sessions/new', MANAGER);
    expect(await screen.findByRole('heading', { name: 'New session' }, { timeout: 4000 })).toBeTruthy();
  });
});

describe('route guards: administrator', () => {
  it('opens user management', async () => {
    renderAt('/admin/users', ADMIN);
    expect(await screen.findByRole('link', { name: 'Dana Lee' }, { timeout: 4000 })).toBeTruthy();
  });

  it('filters users by role through the query string', async () => {
    renderAt('/admin/users?role=user', ADMIN);
    expect(await screen.findByRole('link', { name: 'Mason Silva' }, { timeout: 4000 })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Dana Lee' })).toBeNull();
  });
});

describe('API: the server enforces the same rules', () => {
  const statusOf = async (call: () => Promise<unknown>) => {
    try {
      await call();
      return 200;
    } catch (error) {
      return error instanceof ApiError ? error.status : -1;
    }
  };
  const as = (userId: string | null) => {
    apiConfig.authToken = userId ? `mock-token-${userId}` : null;
  };

  it('answers 401 without a token', async () => {
    as(null);
    expect(await statusOf(() => httpClient.get('/athletes'))).toBe(401);
  });

  it('answers 403 when an athlete calls staff endpoints directly (bypassing the UI)', async () => {
    as(ATHLETE);
    expect(await statusOf(() => httpClient.get('/sensor-log'))).toBe(403);
    expect(await statusOf(() => httpClient.get('/athletes/search?q=a'))).toBe(403);
    expect(await statusOf(() => httpClient.get('/athletes/a1'))).toBe(403);
    expect(await statusOf(() => httpClient.get('/admin/users'))).toBe(403);
    expect(await statusOf(() => httpClient.post('/sessions', {}))).toBe(403);
    expect(await statusOf(() => httpClient.get('/athletes/a4'))).toBe(200);
  });

  it('filters lists instead of leaking other athletes', async () => {
    as(ATHLETE);
    const roster = await httpClient.get<{ id: string }[]>('/athletes');
    expect(roster.map((a) => a.id)).toEqual(['a4']);
    const records = await httpClient.get<{ athleteId: string }[]>('/sensor-data');
    expect(new Set(records.map((r) => r.athleteId))).toEqual(new Set(['a4']));
  });

  it('answers 403 when a manager calls administration endpoints', async () => {
    as(MANAGER);
    expect(await statusOf(() => httpClient.get('/admin/users'))).toBe(403);
    expect(await statusOf(() => httpClient.get('/admin/audit'))).toBe(403);
    expect(await statusOf(() => httpClient.patch('/admin/users/u3', { role: 'admin' }))).toBe(403);
  });

  it('re-checks the role on every request, so a role change applies at once', async () => {
    as('u3'); // Dana Lee, manager
    expect(await statusOf(() => httpClient.get('/admin/users'))).toBe(403);
    as(ADMIN);
    await httpClient.patch('/admin/users/u3', { role: 'admin' });
    as('u3');
    expect(await statusOf(() => httpClient.get('/admin/users'))).toBe(200);
    as(ADMIN);
    await httpClient.patch('/admin/users/u3', { role: 'manager' });
    expect(await statusOf(() => httpClient.patch(`/admin/users/${ADMIN}`, { role: 'user' }))).toBe(400);
  });
});
