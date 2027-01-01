import { useParams } from 'react-router-dom';
import { AthleteLoadContainer, ModalityBreakdownContainer } from '@/features/workload';
import { Card } from '@/shared/ui';

export default function AthleteLoadPage() {
  const { athleteId = '' } = useParams();
  return (
    <>
      <Card title="Sensor modalities in the last 12 sessions (index, 100 = typical training)">
        <ModalityBreakdownContainer athleteId={athleteId} />
      </Card>
      <AthleteLoadContainer athleteId={athleteId} />
    </>
  );
}
