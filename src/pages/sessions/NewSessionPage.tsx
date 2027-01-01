import { Link } from 'react-router-dom';
import { CreateSessionContainer } from '@/features/sessions';
import { Card, PageHeader } from '@/shared/ui';

export default function NewSessionPage() {
  return (
    <>
      <Link to=".." className="back-link">
        ← Back to the sessions
      </Link>
      <PageHeader title="New session" subtitle="Plan a training session or a match" />
      <Card>
        <CreateSessionContainer />
      </Card>
    </>
  );
}
