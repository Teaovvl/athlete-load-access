import { Link } from 'react-router-dom';
import { Can, usePermissions } from '@/features/auth';
import { SessionsListContainer } from '@/features/sessions';
import { Card, PageHeader } from '@/shared/ui';

export default function SessionsPage() {
  const { can } = usePermissions();
  return (
    <>
      <PageHeader
        title={can('athletes:view-any') ? 'Sessions' : 'My sessions'}
        subtitle="Training sessions and matches · filters are kept in the URL"
        actions={
          <Can permission="sessions:create">
            <Link className="button" to="new">
              + New session
            </Link>
          </Can>
        }
      />
      <Card>
        <SessionsListContainer />
      </Card>
    </>
  );
}
