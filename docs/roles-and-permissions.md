# Role and permission specification

Source of truth: [`src/core/auth/permissions.ts`](../src/core/auth/permissions.ts).
The route guards, the sidebar, the `<Can>` component and the mock API all read this one table.

## Roles

| Role | Who in the domain | Demo account | Start page |
|---|---|---|---|
| **Administrator** (`admin`) | System administrator of the club | `admin@team.io` / `admin123` | `/` (team dashboard) |
| **Manager** (`manager`) | Head coach, sport scientist | `coach@team.io` / `coach123`, `scientist@team.io` / `science123` | `/` (team dashboard) |
| **Regular user** (`user`) | Athlete, linked to one athlete record | `athlete@team.io` / `athlete123` (Mason Silva, `a4`), `liam@team.io` / `athlete123` (`a1`) | `/athletes/<own id>` |

## Permissions

| Permission | Meaning | Admin | Manager | User |
|---|---|:-:|:-:|:-:|
| `dashboard:view` | Team dashboard, team KPIs and alerts | ✔ | ✔ | — |
| `athletes:list` | Athlete roster and search | ✔ | ✔ | — |
| `athletes:view-any` | Profile and load of any athlete | ✔ | ✔ | — |
| `athletes:view-own` | Profile and load of the own athlete record | ✔ | — | ✔ |
| `sessions:view` | Session history (a user sees only own sessions) | ✔ | ✔ | ✔ |
| `sessions:create` | Plan a new session | ✔ | ✔ | — |
| `sensorLog:view` | Raw sensor records of the squad | ✔ | ✔ | — |
| `settings:profile` | Own profile | ✔ | ✔ | ✔ |
| `settings:workload` | ACWR thresholds, fusion weights | ✔ | ✔ | — |
| `settings:system` | System settings (demo mode) | ✔ | — | — |
| `users:manage` | User accounts and roles | ✔ | — | — |
| `audit:view` | Security audit log | ✔ | — | — |

Object-level rule (on top of the role): `canViewAthlete(user, id)` is true when the user has
`athletes:view-any`, or has `athletes:view-own` and `id === user.athleteId`.

## Where each rule is enforced

| Layer | Mechanism | File |
|---|---|---|
| Navigation | Sidebar items and tabs are filtered with `can()` | `src/app/layout/AppLayout.tsx`, `src/pages/*/…Layout.tsx` |
| UI elements | `<Can permission="…">` hides buttons and links | `src/features/auth/guards/Can.tsx` |
| Routes | `RequireAuth`, `RequirePermission`, `RequireAthleteAccess`, `HomeRoute` | `src/features/auth/guards/`, `src/app/routes.tsx` |
| API (the real protection) | Every handler calls `authorize()` → 401 / 403, lists are filtered per user | `src/mocks/handlers.ts` |
| Audit | Sign-ins, failed sign-ins, API 403, route denials, role changes | `src/mocks/handlers.ts`, `/admin/audit` |

## Route access matrix (measured)

Produced by `npm run demo` (`docs/demo/results.json`): every route opened in Chromium with every role.

| Route | Admin | Manager | User |
|---|---|---|---|
| `/` | allowed | allowed | redirect → `/athletes/a4` |
| `/athletes`, `/athletes?risk=high&sort=acwr` | allowed | allowed | **denied** |
| `/athletes/a4`, `/athletes/a4/load` (own) | allowed | allowed | allowed |
| `/athletes/a1`, `/athletes/a1/sessions` (other athlete) | allowed | allowed | **denied** |
| `/sessions` | allowed | allowed | allowed (own sessions) |
| `/sessions/new` | allowed | allowed | **denied** |
| `/sensor-log` | allowed | allowed | **denied** |
| `/settings/profile` | allowed | allowed | allowed |
| `/settings/workload` | allowed | allowed | **denied** |
| `/settings/system` | allowed | **denied** | **denied** |
| `/admin/users`, `/admin/roles`, `/admin/audit` | allowed | **denied** | **denied** |
| any route as a guest | → `/login` (return address kept) | | |
