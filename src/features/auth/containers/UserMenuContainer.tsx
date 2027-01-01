import { useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '@/shared/hooks/store';
import { UserMenu } from '../components/UserMenu';
import { logout, selectCurrentUser } from '../model/authSlice';

export function UserMenuContainer() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const user = useAppSelector(selectCurrentUser);
  if (!user) return null;
  const handleLogout = () => {
    dispatch(logout());
    // An explicit logout forgets the current page: the next person who signs
    // in (maybe with another role) starts on their own start page. Only an
    // expired session (HTTP 401) brings the user back to where they were.
    navigate('/login', { replace: true });
  };
  return <UserMenu user={user} onLogout={handleLogout} />;
}
