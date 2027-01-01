import { ProfileContainer } from '@/features/auth';
import { Card } from '@/shared/ui';

export default function ProfileSettingsPage() {
  return (
    <Card title="Profile">
      <ProfileContainer />
    </Card>
  );
}
