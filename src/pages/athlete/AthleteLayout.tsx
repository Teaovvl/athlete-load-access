import { NavLink, Outlet, useLocation, useParams } from 'react-router-dom';
import { AthleteHeaderContainer } from '@/features/athletes';
import { usePermissions } from '@/features/auth';

const TABS = [
  { to: '', label: 'Overview', end: true },
  { to: 'load', label: 'Workload', end: false },
  { to: 'sessions', label: 'Sessions', end: false },
];

/**
 * Shared layout of /athletes/:athleteId/* (nested routes).
 * The header and the tabs stay mounted while the user switches tabs; only
 * the <Outlet /> changes.
 */
export default function AthleteLayout() {
  const { athleteId = '' } = useParams();
  const { user } = usePermissions();
  const location = useLocation();
  if (!user) return null;
  return (
    <>
      <AthleteHeaderContainer athleteId={athleteId} user={user} />
      <nav className="tabs" aria-label="Athlete sections">
        {TABS.map((tab) => (
          // location.state (the list the user came from) is passed on, so
          // "Back to the list" still restores the search after switching tabs.
          <NavLink key={tab.label} to={tab.to} end={tab.end} state={location.state} className="tabs__item">
            {tab.label}
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </>
  );
}
