# Athlete Load Access

**Assignment 3 — Reactive data processing and advanced client-side routing**

Author: Amina Nigmatullina, group CSE 2602-M

This is the third step of the same React application: the workload monitoring dashboard for team
sports from Assignment 1 (modular architecture) and Assignment 2 (performance optimization).
In this assignment it becomes an information management system with **three user roles**,
**reactive server-side search** built on Redux Toolkit, **nested routes with shared layouts** and
**role-based protected routes**, with the same rules enforced by the (mock) backend.

The technical report (in Russian) is here: [`docs/Технический_отчет.docx`](docs/Технический_отчет.docx).

---

## Quick start

```bash
npm install
npm run dev          # http://localhost:5173
```

Sign in with one of the demo accounts (the login page has one-click buttons):

| Role | Email | Password | What they see |
|---|---|---|---|
| Administrator | `admin@team.io` | `admin123` | everything + Administration (users, roles, audit log) + system settings |
| Manager (head coach) | `coach@team.io` | `coach123` | the whole squad: dashboard, athletes, sessions, sensor log, workload settings |
| Regular user (athlete) | `athlete@team.io` | `athlete123` | only their own profile, workload and sessions |

Other scripts:

```bash
npm test             # 51 tests: permissions, search race conditions, unauthorized access scenarios
npm run lint
npm run build && npm run preview     # production build on :4173
npm run demo         # (with preview running) screenshots + measurements -> docs/
```

There is no real backend: a mock REST API (MSW) runs in the browser, the same as in A1 and A2.
It now checks the caller's permission on every request and keeps an audit log. Because it lives in
the browser tab, its data resets on a page reload.

---

## Where to find each part of the assignment

| Assignment task | What was done | Where |
|---|---|---|
| **Task 1.** Async data with Redux Toolkit | `createAsyncThunk` for search, athlete detail, session detail, admin users/audit; `pending / fulfilled / rejected` with `AbortSignal`, `rejectWithValue`, requestId checks, cache | `src/features/athletes/model/athleteSearchSlice.ts`, `athleteDetailSlice.ts`, `src/features/sessions/model/sessionDetailSlice.ts`, `src/features/admin/model/adminSlice.ts` |
| Integration with routing | URL query string → thunk (`useAthleteSearch`), URL parameter → thunk (`useLoadAthleteDetail`, `SessionDetailContainer`); changing the URL aborts the previous request | `src/features/athletes/hooks/` |
| **Task 2.** Nested routes, shared layouts | `AppLayout` → `AthleteLayout` (tabs), `SettingsLayout`, `AdminLayout` | `src/app/routes.tsx`, `src/pages/**` |
| Dynamic parameters | `/athletes/:athleteId/*`, `/sessions/:sessionId`, `/admin/users/:userId` | `src/app/routes.tsx` |
| Query-string filtering | `/athletes?q=&position=&risk=&sort=`, `/sessions?type=&period=`, `/admin/users?role=&q=`, `/admin/audit?type=` | `src/features/athletes/lib/searchQuery.ts`, `src/features/sessions/lib/sessionFilters.ts` |
| Navigation state | Filters in the URL (Back/Forward, reload, shared link), `location.state.from` for "Back to the list", search cache, `ScrollRestoration`, return address after login | see report section 4 |
| Lazy-loaded routes | Every page is `React.lazy`; the admin module is downloaded only by administrators (measured) | `src/app/routes.tsx`, `docs/demo/results.json` → `chunks` |
| **Task 3.** Roles and permissions | 3 roles, 12 permissions, object-level rule for athlete records | `src/core/auth/permissions.ts`, [`docs/roles-and-permissions.md`](docs/roles-and-permissions.md) |
| Protected route components | `RequireAuth`, `RequirePermission`, `RequireAthleteAccess`, `HomeRoute`, `<Can>` | `src/features/auth/guards/` |
| Server-side enforcement | 401 / 403 on every endpoint, per-user filtering, audit log | `src/mocks/handlers.ts` |
| Unauthorized access tests | 23 integration tests (real routes + store + mock API) and a route × role matrix in Chromium | `src/test/access.test.tsx`, `docs/demo/results.json` → `access` |
| **Task 4.** Technical analysis | Reactive approach, race conditions, redundant requests, security architecture | report, sections 3–6 |
| Routing architecture diagram | | [`docs/diagrams/routing.png`](docs/diagrams/routing.png) |
| Demonstration of three roles | Screenshots of every role | [`docs/screenshots/`](docs/screenshots/) |

---

## Reactive search: how it works

```
 keystrokes ──► local state ──► debounce 300 ms ──► URL ?q=mas&position=Defender
                                                        │  (useSearchParams)
                                                        ▼
                             canonical key "position=Defender&q=mas" (distinct until changed)
                                                        │  useEffect([key])
                                                        ▼
                       dispatch(searchAthletes(query))  ── cleanup: promise.abort()
                                                        │
                    ┌──── fresh in cache? ──── yes ──► fulfilled at once, no request
                    │
                    └──── no ──► GET /api/athletes/search (AbortSignal)
                                                        │
                     fulfilled: requestId === currentRequestId ? show : ignore (stale)
                     rejected:  aborted ? ignore : show error + Retry (403 → permission message)
```

| RxJS operator (Angular variant) | Equivalent here |
|---|---|
| `BehaviorSubject` | Redux store + URL query string |
| `debounceTime(300)` | `useDebouncedValue(text, 300)` before writing to the URL |
| `distinctUntilChanged()` | the effect depends only on the canonical query key |
| `switchMap()` | `promise.abort()` in the effect cleanup + `requestId` check in the reducer |
| `catchError()` | `rejectWithValue(toErrorInfo(error))` → `status: 'failed'`, Retry button |
| `shareReplay` / cache | 60-second cache in the slice, answered in `pending` without a request |

### Measured (production build, `npm run demo`, 10 cold runs)

| Scenario | Result |
|---|---|
| Fast typing, 5 keys 60 ms apart | **50 keystrokes → 10 requests** (1 per search, −80 %) |
| Typing with 380 ms pauses ("d", "a", "n") | 30 requests, **13 cancelled** by AbortController, 17 completed; the correct result ("Daniel Kim") in 10/10 runs |
| Open an athlete, then "Back to the list" | **0 requests** (cache), list shown in 109 ms (median), filters restored |
| "Next →" 4 times, 100 ms apart, on `/athletes/:athleteId` | 40 requests, **30 cancelled**, header always matches the URL (10/10) |
| JS chunks of the admin module downloaded by a user / manager / admin | 0 / 0 / 4 |

---

## Project structure (changes in A3)

```
src/
  core/auth/permissions.ts        roles, permissions, hasPermission, canViewAthlete
  app/routes.tsx                  route tree (nested, lazy, guarded)
  app/layout/AppLayout.tsx        shared layout, nav filtered by permission, ScrollRestoration
  features/auth/guards/           RequirePermission, RequireAthleteAccess, HomeRoute, Can, AccessDenied
  features/athletes/              reactive search (slice, hook, toolbar, request monitor), athlete detail
  features/sessions/              query-string filters, session detail by :sessionId
  features/admin/                 users, role change, permission matrix, audit log (lazy pages)
  pages/athlete|sessions|settings|admin/   layouts and nested pages
  mocks/handlers.ts               authorize() on every endpoint, audit log
  test/access.test.tsx            unauthorized access scenarios
```

History: the first commit is Assignment 2 unchanged, so `git diff e1f364a` shows everything done
for Assignment 3.
