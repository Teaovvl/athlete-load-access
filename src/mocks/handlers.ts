/**
 * REST API of the mock backend (Mock Service Worker).
 * The frontend calls these endpoints with ordinary fetch(), exactly as it
 * would call a real server; replacing the mock with a real backend requires
 * no change in the application code.
 *
 * Assignment 3: every endpoint checks the permission of the caller itself
 * (HTTP 401 without a valid token, HTTP 403 without the permission). The route
 * guards in the browser only hide what the user may not open; this layer is
 * the one that actually protects the data.
 */
import { delay, http, HttpResponse } from 'msw';
import {
  canViewAthlete,
  hasPermission,
  ROLES,
  type Permission,
} from '@/core/auth/permissions';
import type {
  AthleteDetail,
  AthleteSearchItem,
  AthleteSearchResponse,
  AuditEvent,
  Forecast,
  Position,
  RiskLevel,
  Session,
  SessionDetail,
  SessionType,
  User,
  UserRole,
} from '@/core/domain/types';
import { addDays, lastNDates, todayISO } from '@/shared/lib/dates';
import { classifyRisk, computeAcwr, DEFAULT_THRESHOLDS, round } from '@/shared/lib/workload';
import {
  addSession,
  athletes,
  HISTORY_DAYS,
  nextSessionId,
  sensorRecords,
  sessions,
  trueDailyLoad,
  users,
} from './db';
import { getSensorLog } from './archive';

const API = '/api';

type StoredUser = (typeof users)[number];

/* ---------- helpers ---------- */

function simulatedError(request: Request) {
  if (request.headers.get('X-Simulate-Error') === '1') {
    return HttpResponse.json(
      { message: 'Simulated server error (demo mode is enabled in Settings)' },
      { status: 500 },
    );
  }
  return null;
}

function currentUser(request: Request): StoredUser | null {
  const token = request.headers.get('Authorization')?.replace('Bearer ', '');
  return users.find((u) => token === `mock-token-${u.id}`) ?? null;
}

function toPublic(user: StoredUser): User {
  const { password: _omit, ...publicUser } = user;
  void _omit;
  return publicUser;
}

const unauthorized = () => HttpResponse.json({ message: 'Session expired, please log in' }, { status: 401 });
const latency = () => delay(400 + Math.random() * 500);

/* ---------- security audit log (kept in memory) ---------- */

export const auditLog: AuditEvent[] = [];
let auditCounter = 0;

export function audit(event: Omit<AuditEvent, 'id' | 'at'>) {
  auditCounter += 1;
  auditLog.unshift({ id: `e${auditCounter}`, at: new Date().toISOString(), ...event });
  if (auditLog.length > 500) auditLog.pop();
}

function forbidden(request: Request, user: StoredUser, required: string) {
  audit({
    type: 'api-denied',
    userId: user.id,
    userName: user.name,
    role: user.role,
    detail: `${request.method} ${new URL(request.url).pathname} (needs ${required})`,
  });
  return HttpResponse.json(
    { message: `Access denied: your role (${user.role}) has no "${required}" permission` },
    { status: 403 },
  );
}

/**
 * Authentication + authorization of one request.
 * Returns the user, or the HTTP response that must be sent instead.
 */
function authorize(request: Request, permission?: Permission): StoredUser | Response {
  const user = currentUser(request);
  if (!user) return unauthorized();
  if (permission && !hasPermission(user, permission)) return forbidden(request, user, permission);
  return user;
}

/* ---------- workload summary computed by the "server" ---------- */

function athleteSummary(athleteId: string) {
  const history = trueDailyLoad.get(athleteId) ?? new Map<string, number>();
  const daily = lastNDates(todayISO(), 28).map((d) => history.get(d) ?? 0);
  const { acute, chronic, ratio } = computeAcwr(daily);
  const from7 = addDays(todayISO(), -6);
  const own = sessions.filter((s) => s.athleteIds.includes(athleteId));
  const last = own.reduce<Session | null>((a, s) => (!a || s.date > a.date ? s : a), null);
  return {
    acwr: ratio === null ? null : round(ratio),
    risk: classifyRisk(ratio, DEFAULT_THRESHOLDS) as RiskLevel,
    acute: Math.round(acute),
    chronic: Math.round(chronic),
    sessionsLast7Days: own.filter((s) => s.date >= from7).length,
    lastSessionDate: last?.date ?? null,
  };
}

const SORTS = {
  number: (a: AthleteSearchItem, b: AthleteSearchItem) => a.number - b.number,
  name: (a: AthleteSearchItem, b: AthleteSearchItem) => a.name.localeCompare(b.name),
  acwr: (a: AthleteSearchItem, b: AthleteSearchItem) => (b.acwr ?? -1) - (a.acwr ?? -1),
  age: (a: AthleteSearchItem, b: AthleteSearchItem) => a.age - b.age,
};

/* ---------- handlers ---------- */

export const handlers = [
  /* ---------- auth ---------- */
  http.post(`${API}/auth/login`, async ({ request }) => {
    await latency();
    const { email, password } = (await request.json()) as { email: string; password: string };
    const user = users.find((u) => u.email === email.trim().toLowerCase() && u.password === password);
    if (!user) {
      audit({ type: 'login-failed', userId: null, userName: email, role: null, detail: 'Wrong email or password' });
      return HttpResponse.json({ message: 'Invalid email or password' }, { status: 401 });
    }
    audit({ type: 'login', userId: user.id, userName: user.name, role: user.role, detail: 'Signed in' });
    return HttpResponse.json({ token: `mock-token-${user.id}`, user: toPublic(user) });
  }),

  http.get(`${API}/auth/me`, async ({ request }) => {
    await latency();
    const user = currentUser(request);
    if (!user) return unauthorized();
    return HttpResponse.json(toPublic(user));
  }),

  http.put(`${API}/auth/me`, async ({ request }) => {
    await latency();
    const user = authorize(request, 'settings:profile');
    if (user instanceof Response) return user;
    const error = simulatedError(request);
    if (error) return error;
    const { name } = (await request.json()) as { name: string };
    if (!name?.trim()) return HttpResponse.json({ message: 'Name must not be empty' }, { status: 400 });
    user.name = name.trim();
    return HttpResponse.json(toPublic(user));
  }),

  /** The browser reports routes that its guards refused (shown in the audit log). */
  http.post(`${API}/audit/route-denials`, async ({ request }) => {
    const user = currentUser(request);
    if (!user) return unauthorized();
    const { path, reason } = (await request.json()) as { path: string; reason: string };
    audit({ type: 'route-denied', userId: user.id, userName: user.name, role: user.role, detail: `${path} (${reason})` });
    return new HttpResponse(null, { status: 204 });
  }),

  /* ---------- athletes ---------- */

  /** Roster used for names and charts. An athlete receives only their own record. */
  http.get(`${API}/athletes`, async ({ request }) => {
    await latency();
    const user = authorize(request);
    if (user instanceof Response) return user;
    const visible = athletes.filter((a) => canViewAthlete(user, a.id));
    return simulatedError(request) ?? HttpResponse.json(visible);
  }),

  /**
   * Server-side search: ?q=&position=&risk=&sort=
   * The latency is deliberately random (150-1350 ms), so responses of quickly
   * typed queries can come back in a different order than they were sent.
   */
  http.get(`${API}/athletes/search`, async ({ request }) => {
    await delay(150 + Math.random() * 1200);
    const user = authorize(request, 'athletes:list');
    if (user instanceof Response) return user;
    const error = simulatedError(request);
    if (error) return error;

    const url = new URL(request.url);
    const q = (url.searchParams.get('q') ?? '').trim().toLowerCase();
    const position = url.searchParams.get('position') as Position | null;
    const risk = url.searchParams.get('risk') as RiskLevel | null;
    const sort = (url.searchParams.get('sort') ?? 'number') as keyof typeof SORTS;

    const items: AthleteSearchItem[] = athletes
      .map((a) => ({ ...a, ...athleteSummary(a.id) }))
      .filter(
        (a) =>
          (!q || a.name.toLowerCase().includes(q) || String(a.number) === q) &&
          (!position || a.position === position) &&
          (!risk || a.risk === risk),
      )
      .sort(SORTS[sort] ?? SORTS.number);

    const body: AthleteSearchResponse = { items, total: items.length, serverTime: new Date().toISOString() };
    return HttpResponse.json(body);
  }),

  http.get(`${API}/athletes/:id`, async ({ request, params }) => {
    await delay(250 + Math.random() * 700);
    const user = authorize(request);
    if (user instanceof Response) return user;
    const athleteId = String(params.id);
    if (!canViewAthlete(user, athleteId)) return forbidden(request, user, 'athletes:view-any');
    const error = simulatedError(request);
    if (error) return error;
    const athlete = athletes.find((a) => a.id === athleteId);
    if (!athlete) return HttpResponse.json({ message: 'Athlete not found' }, { status: 404 });
    const body: AthleteDetail = { athlete, summary: athleteSummary(athleteId) };
    return HttpResponse.json(body);
  }),

  /* ---------- load forecast (placeholder for the dissertation model) ---------- */
  http.get(`${API}/athletes/:id/forecast`, async ({ request, params }) => {
    await latency();
    const user = authorize(request);
    if (user instanceof Response) return user;
    const athleteId = String(params.id);
    if (!canViewAthlete(user, athleteId)) return forbidden(request, user, 'athletes:view-any');
    const error = simulatedError(request);
    if (error) return error;

    const history = trueDailyLoad.get(athleteId);
    if (!history) return HttpResponse.json({ message: 'Athlete not found' }, { status: 404 });

    // Exponentially weighted mean of the last 14 days, projected over the
    // planned micro-cycle. The real fusion/forecast model will replace this.
    const today = todayISO();
    let ewma = 0;
    for (let i = Math.min(13, HISTORY_DAYS - 1); i >= 0; i--) {
      ewma = 0.25 * (history.get(addDays(today, -i)) ?? 0) + 0.75 * ewma;
    }
    const plan = [0, 0.45, 1, 1, 1, 0.8, 1.45]; // Sun..Sat
    const weeklyMean = (ewma * 7) / plan.reduce((a, b) => a + b, 0);
    const forecast: Forecast = {
      athleteId,
      model: 'EWMA baseline (mock) — to be replaced by the multimodal fusion model',
      horizonDays: 7,
      points: Array.from({ length: 7 }, (_, i) => {
        const date = addDays(today, i + 1);
        const predicted = Math.round(weeklyMean * plan[new Date(date).getDay()]);
        return { date, predicted, lower: Math.round(predicted * 0.85), upper: Math.round(predicted * 1.15) };
      }),
    };
    return HttpResponse.json(forecast);
  }),

  /* ---------- sessions ---------- */

  /** A manager sees all sessions, an athlete only the sessions they took part in. */
  http.get(`${API}/sessions`, async ({ request }) => {
    await latency();
    const user = authorize(request, 'sessions:view');
    if (user instanceof Response) return user;
    const visible = sessions.filter((s) => s.athleteIds.some((id) => canViewAthlete(user, id)));
    const sorted = [...visible].sort((a, b) => b.date.localeCompare(a.date));
    return simulatedError(request) ?? HttpResponse.json(sorted);
  }),

  http.get(`${API}/sessions/:id`, async ({ request, params }) => {
    await delay(250 + Math.random() * 600);
    const user = authorize(request, 'sessions:view');
    if (user instanceof Response) return user;
    const error = simulatedError(request);
    if (error) return error;
    const session = sessions.find((s) => s.id === String(params.id));
    if (!session) return HttpResponse.json({ message: 'Session not found' }, { status: 404 });
    if (!session.athleteIds.some((id) => canViewAthlete(user, id))) {
      return forbidden(request, user, 'sessions:view (participant)');
    }
    // An athlete sees that the session took place, but not the data of team-mates.
    const participants = athletes
      .filter((a) => session.athleteIds.includes(a.id) && canViewAthlete(user, a.id))
      .map(({ id, name, number, position }) => {
        const record = sensorRecords.find((r) => r.sessionId === session.id && r.athleteId === id);
        return {
          id,
          name,
          number,
          position,
          distanceM: record?.gps?.distance_m ?? null,
          avgHr: record?.hr?.avg_bpm ?? null,
          rpe: record?.rpe?.rpe_cr10 ?? null,
        };
      });
    const body: SessionDetail = { session, participants, hiddenParticipants: session.athleteIds.length - participants.length };
    return HttpResponse.json(body);
  }),

  http.post(`${API}/sessions`, async ({ request }) => {
    await latency();
    const user = authorize(request, 'sessions:create');
    if (user instanceof Response) return user;
    const error = simulatedError(request);
    if (error) return error;

    const body = (await request.json()) as Omit<Session, 'id'> & { intensity?: number };
    if (!body.title?.trim() || body.athleteIds.length === 0 || body.durationMin <= 0) {
      return HttpResponse.json({ message: 'Title, duration and at least one athlete are required' }, { status: 400 });
    }
    const session: Session = {
      id: nextSessionId(),
      date: body.date,
      title: body.title.trim(),
      type: body.type as SessionType,
      durationMin: body.durationMin,
      athleteIds: body.athleteIds,
    };
    addSession(session, body.intensity);
    return HttpResponse.json(session, { status: 201 });
  }),

  /* ---------- multimodal sensor data ---------- */
  http.get(`${API}/sensor-data`, async ({ request }) => {
    await latency();
    const user = authorize(request);
    if (user instanceof Response) return user;
    if (!hasPermission(user, 'athletes:view-any') && !hasPermission(user, 'athletes:view-own')) {
      return forbidden(request, user, 'athletes:view-own');
    }
    const visible = sensorRecords.filter((r) => canViewAthlete(user, r.athleteId));
    return simulatedError(request) ?? HttpResponse.json(visible);
  }),

  /* ---------- sensor log (two seasons, ~10,000 rows) ---------- */
  http.get(`${API}/sensor-log`, async ({ request }) => {
    await latency();
    const user = authorize(request, 'sensorLog:view');
    if (user instanceof Response) return user;
    return simulatedError(request) ?? HttpResponse.json(getSensorLog());
  }),

  /* ---------- administration ---------- */
  http.get(`${API}/admin/users`, async ({ request }) => {
    await delay(200 + Math.random() * 500);
    const user = authorize(request, 'users:manage');
    if (user instanceof Response) return user;
    const error = simulatedError(request);
    if (error) return error;
    const url = new URL(request.url);
    const role = url.searchParams.get('role');
    const q = (url.searchParams.get('q') ?? '').trim().toLowerCase();
    const list = users
      .filter((u) => (!role || u.role === role) && (!q || `${u.name} ${u.email}`.toLowerCase().includes(q)))
      .map(toPublic);
    return HttpResponse.json(list);
  }),

  http.patch(`${API}/admin/users/:id`, async ({ request, params }) => {
    await latency();
    const admin = authorize(request, 'users:manage');
    if (admin instanceof Response) return admin;
    const error = simulatedError(request);
    if (error) return error;
    const target = users.find((u) => u.id === String(params.id));
    if (!target) return HttpResponse.json({ message: 'User not found' }, { status: 404 });
    const { role } = (await request.json()) as { role: UserRole };
    if (!ROLES.includes(role)) return HttpResponse.json({ message: 'Unknown role' }, { status: 400 });
    if (target.id === admin.id) {
      return HttpResponse.json({ message: 'You cannot change your own role' }, { status: 400 });
    }
    if (role === 'user' && !target.athleteId) {
      return HttpResponse.json(
        { message: 'A regular user must be linked to an athlete record' },
        { status: 400 },
      );
    }
    audit({
      type: 'role-changed',
      userId: admin.id,
      userName: admin.name,
      role: admin.role,
      detail: `${target.name}: ${target.role} → ${role}`,
    });
    target.role = role;
    return HttpResponse.json(toPublic(target));
  }),

  http.get(`${API}/admin/audit`, async ({ request }) => {
    await delay(200 + Math.random() * 400);
    const user = authorize(request, 'audit:view');
    if (user instanceof Response) return user;
    return simulatedError(request) ?? HttpResponse.json(auditLog.slice(0, 200));
  }),
];
