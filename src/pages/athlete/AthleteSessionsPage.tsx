import { useParams } from 'react-router-dom';
import { AthleteSessionsContainer } from '@/features/sessions';
import { Card } from '@/shared/ui';

export default function AthleteSessionsPage() {
  const { athleteId = '' } = useParams();
  return (
    <Card title="Sessions of this athlete">
      <AthleteSessionsContainer athleteId={athleteId} />
    </Card>
  );
}
