import { useParams } from 'react-router-dom';
import { UserDetailContainer } from '@/features/admin';
import { usePermissions } from '@/features/auth';

export default function UserDetailPage() {
  const { userId = '' } = useParams();
  const { user } = usePermissions();
  return <UserDetailContainer userId={userId} currentUserId={user?.id ?? ''} />;
}
