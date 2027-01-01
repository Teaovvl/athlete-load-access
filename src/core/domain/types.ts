/**
 * Domain model shared by the whole application.
 * Kept in the core layer because several features (athletes, sessions,
 * workload, alerts) reason about the same entities.
 */

export type Position = 'Goalkeeper' | 'Defender' | 'Midfielder' | 'Forward';

export interface Athlete {
  id: string;
  name: string;
  number: number;
  position: Position;
  age: number;
  massKg: number;
  maxHr: number;
}

export type SessionType = 'training' | 'match' | 'recovery';

export interface Session {
  id: string;
  date: string; // ISO date, yyyy-mm-dd
  title: string;
  type: SessionType;
  durationMin: number;
  athleteIds: string[];
}

/**
 * Three access levels of the system (Assignment 3):
 * - admin   - system administrator: user accounts, roles, audit log, system settings;
 * - manager - coaching / sport-science staff: the whole squad and all workload data;
 * - user    - an athlete: only their own profile, load and sessions.
 */
export type UserRole = 'admin' | 'manager' | 'user';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  /** Job title shown in the UI, e.g. "Head coach". Not used for access decisions. */
  title: string;
  team: string;
  /** For the `user` role: the athlete record that belongs to this account. */
  athleteId?: string;
}

/** Sensor modalities captured for every athlete in every session. */
export type Modality = 'gps' | 'hr' | 'imu' | 'rpe';

/** Raw payload of a GPS tracker (external load). */
export interface RawGps {
  distance_m: number;
  hsr_m: number; // high-speed running > 19.8 km/h
  sprints: number;
  max_speed_kmh: number;
}

/** Raw payload of a heart-rate strap (internal load): seconds spent in HR zones 1..5. */
export interface RawHr {
  avg_bpm: number;
  max_bpm: number;
  zones_sec: [number, number, number, number, number];
}

/** Raw payload of an inertial measurement unit (accelerometer). */
export interface RawImu {
  player_load_au: number;
  accelerations: number;
  decelerations: number;
}

/** Subjective rating of perceived exertion (CR-10 scale). */
export interface RawRpe {
  rpe_cr10: number;
  duration_min: number;
}

/**
 * One sensor record as delivered by the API. Each modality has its own
 * native format; any of them may be missing (sensor not worn, battery, etc.).
 */
export interface SensorRecord {
  sessionId: string;
  athleteId: string;
  date: string;
  gps?: RawGps;
  hr?: RawHr;
  imu?: RawImu;
  rpe?: RawRpe;
}

/** One row of the sensor log: a sensor record with its session context. */
export interface SensorLogEntry extends SensorRecord {
  sessionType: SessionType;
  durationMin: number;
}

export interface ForecastPoint {
  date: string;
  predicted: number;
  lower: number;
  upper: number;
}

export interface Forecast {
  athleteId: string;
  model: string;
  horizonDays: number;
  points: ForecastPoint[];
}

export type RiskLevel = 'low' | 'optimal' | 'elevated' | 'high' | 'unknown';

/** Relative importance of each modality in the fused load index. */
export type FusionWeights = Record<Modality, number>;

/* ---------- Assignment 3: search, detail views, administration ---------- */

/** Workload figures the server computes for one athlete. */
export interface AthleteSummary {
  acwr: number | null;
  risk: RiskLevel;
  acute: number;
  chronic: number;
  sessionsLast7Days: number;
  lastSessionDate: string | null;
}

export type AthleteSearchItem = Athlete & AthleteSummary;

export interface AthleteSearchResponse {
  items: AthleteSearchItem[];
  total: number;
  serverTime: string;
}

export interface AthleteDetail {
  athlete: Athlete;
  summary: AthleteSummary;
}

export interface SessionParticipant {
  id: string;
  name: string;
  number: number;
  position: Position;
  distanceM: number | null;
  avgHr: number | null;
  rpe: number | null;
}

export interface SessionDetail {
  session: Session;
  participants: SessionParticipant[];
  /** Participants the caller may not see (an athlete does not see team-mates). */
  hiddenParticipants: number;
}

export type AuditEventType = 'login' | 'login-failed' | 'api-denied' | 'route-denied' | 'role-changed';

export interface AuditEvent {
  id: string;
  at: string;
  type: AuditEventType;
  userId: string | null;
  userName: string;
  role: UserRole | null;
  detail: string;
}
