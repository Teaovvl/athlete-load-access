import { useParams } from 'react-router-dom';
import { SessionDetailContainer } from '@/features/sessions';

export default function SessionDetailPage() {
  const { sessionId = '' } = useParams();
  return <SessionDetailContainer sessionId={sessionId} />;
}
