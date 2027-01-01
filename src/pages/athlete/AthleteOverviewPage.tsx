import { useParams } from 'react-router-dom';
import { AthleteOverviewContainer } from '@/features/athletes';

export default function AthleteOverviewPage() {
  const { athleteId = '' } = useParams();
  return <AthleteOverviewContainer athleteId={athleteId} />;
}
