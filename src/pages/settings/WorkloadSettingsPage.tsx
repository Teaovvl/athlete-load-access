import { FusionWeightsContainer, ThresholdsSettingsContainer } from '@/features/settings';
import { Card } from '@/shared/ui';

export default function WorkloadSettingsPage() {
  return (
    <div className="grid-2">
      <Card title="ACWR risk thresholds">
        <ThresholdsSettingsContainer />
      </Card>
      <Card title="Fusion weights of sensor modalities">
        <FusionWeightsContainer />
      </Card>
    </div>
  );
}
