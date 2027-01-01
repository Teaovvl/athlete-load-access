import { describe, expect, it } from 'vitest';
import { canViewAthlete, hasPermission, homePath, PERMISSIONS, ROLE_PERMISSIONS } from './permissions';

const admin = { role: 'admin' as const };
const manager = { role: 'manager' as const };
const athlete = { role: 'user' as const, athleteId: 'a4' };

describe('role and permission model', () => {
  it('gives the administrator every permission', () => {
    expect(ROLE_PERMISSIONS.admin).toEqual([...PERMISSIONS]);
  });

  it('keeps administration away from managers', () => {
    expect(hasPermission(manager, 'users:manage')).toBe(false);
    expect(hasPermission(manager, 'audit:view')).toBe(false);
    expect(hasPermission(manager, 'settings:system')).toBe(false);
    expect(hasPermission(manager, 'sessions:create')).toBe(true);
    expect(hasPermission(manager, 'sensorLog:view')).toBe(true);
  });

  it('limits a regular user to their own data', () => {
    expect(ROLE_PERMISSIONS.user).toEqual(['athletes:view-own', 'sessions:view', 'settings:profile']);
    expect(hasPermission(athlete, 'athletes:list')).toBe(false);
    expect(hasPermission(athlete, 'dashboard:view')).toBe(false);
    expect(hasPermission(athlete, 'sessions:create')).toBe(false);
  });

  it('denies everything to a guest', () => {
    for (const permission of PERMISSIONS) expect(hasPermission(null, permission)).toBe(false);
  });

  it('applies the object-level rule to athlete records', () => {
    expect(canViewAthlete(athlete, 'a4')).toBe(true);
    expect(canViewAthlete(athlete, 'a1')).toBe(false);
    expect(canViewAthlete({ role: 'user' }, 'a4')).toBe(false); // account not linked to an athlete
    expect(canViewAthlete(manager, 'a1')).toBe(true);
    expect(canViewAthlete(admin, 'a1')).toBe(true);
    expect(canViewAthlete(null, 'a4')).toBe(false);
  });

  it('sends every role to a start page it may open', () => {
    expect(homePath(admin)).toBe('/');
    expect(homePath(manager)).toBe('/');
    expect(homePath(athlete)).toBe('/athletes/a4');
  });
});
