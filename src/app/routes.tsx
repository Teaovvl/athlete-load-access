/**
 * Route tree of the application (Assignment 3, Task 2 and Task 3).
 *
 *   /login                                  public
 *   /                                       RequireAuth -> AppLayout (shared layout)
 *   ├─ (index)                              HomeRoute: dashboard, or the own profile of an athlete
 *   ├─ athletes                             RequirePermission athletes:list   ?q=&position=&risk=&sort=
 *   ├─ athletes/:athleteId                  RequireAthleteAccess -> AthleteLayout (tabs)
 *   │   ├─ (index)  overview
 *   │   ├─ load     workload charts
 *   │   └─ sessions sessions of the athlete
 *   ├─ sessions                             RequirePermission sessions:view   ?type=&period=
 *   │   ├─ (index)  history
 *   │   ├─ new      RequirePermission sessions:create
 *   │   └─ :sessionId
 *   ├─ sensor-log                           RequirePermission sensorLog:view
 *   ├─ settings                             SettingsLayout (tabs)
 *   │   ├─ (index)  -> profile
 *   │   ├─ profile
 *   │   ├─ workload RequirePermission settings:workload
 *   │   └─ system   RequirePermission settings:system
 *   ├─ admin                                RequirePermission users:manage -> AdminLayout (lazy module)
 *   │   ├─ (index)  -> users
 *   │   ├─ users    ?role=&q=
 *   │   ├─ users/:userId
 *   │   ├─ roles
 *   │   └─ audit    RequirePermission audit:view   ?type=
 *   └─ *                                    NotFound
 *
 * Every page is a React.lazy chunk. The guards are rendered above the lazy
 * pages, so the code of a module is downloaded only by users who may open it.
 */
import { lazy } from 'react';
import { Navigate, type RouteObject } from 'react-router-dom';
import {
  HomeRoute,
  RequireAthleteAccess,
  RequireAuth,
  RequirePermission,
} from '@/features/auth';
import LoginPage from '@/pages/LoginPage';
import { AppLayout } from './layout/AppLayout';

const DashboardPage = lazy(() => import('@/pages/DashboardPage'));
const AthletesPage = lazy(() => import('@/pages/AthletesPage'));
const AthleteLayout = lazy(() => import('@/pages/athlete/AthleteLayout'));
const AthleteOverviewPage = lazy(() => import('@/pages/athlete/AthleteOverviewPage'));
const AthleteLoadPage = lazy(() => import('@/pages/athlete/AthleteLoadPage'));
const AthleteSessionsPage = lazy(() => import('@/pages/athlete/AthleteSessionsPage'));
const SessionsPage = lazy(() => import('@/pages/sessions/SessionsPage'));
const NewSessionPage = lazy(() => import('@/pages/sessions/NewSessionPage'));
const SessionDetailPage = lazy(() => import('@/pages/sessions/SessionDetailPage'));
const SensorLogPage = lazy(() => import('@/pages/SensorLogPage'));
const SettingsLayout = lazy(() => import('@/pages/settings/SettingsLayout'));
const ProfileSettingsPage = lazy(() => import('@/pages/settings/ProfileSettingsPage'));
const WorkloadSettingsPage = lazy(() => import('@/pages/settings/WorkloadSettingsPage'));
const SystemSettingsPage = lazy(() => import('@/pages/settings/SystemSettingsPage'));
// The admin module: four pages that only administrators ever download.
const AdminLayout = lazy(() => import('@/pages/admin/AdminLayout'));
const UsersPage = lazy(() => import('@/pages/admin/UsersPage'));
const UserDetailPage = lazy(() => import('@/pages/admin/UserDetailPage'));
const RolesPage = lazy(() => import('@/pages/admin/RolesPage'));
const AuditPage = lazy(() => import('@/pages/admin/AuditPage'));
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'));

export const routes: RouteObject[] = [
  { path: '/login', element: <LoginPage /> },
  {
    path: '/',
    element: (
      <RequireAuth>
        <AppLayout />
      </RequireAuth>
    ),
    children: [
      {
        index: true,
        element: (
          <HomeRoute>
            <DashboardPage />
          </HomeRoute>
        ),
      },
      {
        path: 'athletes',
        children: [
          {
            index: true,
            element: (
              <RequirePermission permission="athletes:list">
                <AthletesPage />
              </RequirePermission>
            ),
          },
          {
            path: ':athleteId',
            element: <RequireAthleteAccess />,
            children: [
              {
                element: <AthleteLayout />,
                children: [
                  { index: true, element: <AthleteOverviewPage /> },
                  { path: 'load', element: <AthleteLoadPage /> },
                  { path: 'sessions', element: <AthleteSessionsPage /> },
                ],
              },
            ],
          },
        ],
      },
      {
        path: 'sessions',
        element: <RequirePermission permission="sessions:view" />,
        children: [
          { index: true, element: <SessionsPage /> },
          {
            path: 'new',
            element: (
              <RequirePermission permission="sessions:create">
                <NewSessionPage />
              </RequirePermission>
            ),
          },
          { path: ':sessionId', element: <SessionDetailPage /> },
        ],
      },
      {
        path: 'sensor-log',
        element: (
          <RequirePermission permission="sensorLog:view">
            <SensorLogPage />
          </RequirePermission>
        ),
      },
      {
        path: 'settings',
        element: <SettingsLayout />,
        children: [
          { index: true, element: <Navigate to="profile" replace /> },
          { path: 'profile', element: <ProfileSettingsPage /> },
          {
            path: 'workload',
            element: (
              <RequirePermission permission="settings:workload">
                <WorkloadSettingsPage />
              </RequirePermission>
            ),
          },
          {
            path: 'system',
            element: (
              <RequirePermission permission="settings:system">
                <SystemSettingsPage />
              </RequirePermission>
            ),
          },
        ],
      },
      {
        path: 'admin',
        element: <RequirePermission permission="users:manage" />,
        children: [
          {
            element: <AdminLayout />,
            children: [
              { index: true, element: <Navigate to="users" replace /> },
              { path: 'users', element: <UsersPage /> },
              { path: 'users/:userId', element: <UserDetailPage /> },
              { path: 'roles', element: <RolesPage /> },
              {
                path: 'audit',
                element: (
                  <RequirePermission permission="audit:view">
                    <AuditPage />
                  </RequirePermission>
                ),
              },
            ],
          },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
