import { DemoSettingsContainer } from '@/features/settings';
import { Card } from '@/shared/ui';

export default function SystemSettingsPage() {
  return (
    <Card title="Demo mode">
      <DemoSettingsContainer />
    </Card>
  );
}
