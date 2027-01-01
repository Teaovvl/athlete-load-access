import { AuditLogContainer } from '@/features/admin';
import { Card } from '@/shared/ui';

export default function AuditPage() {
  return (
    <Card title="Security audit log">
      <AuditLogContainer />
    </Card>
  );
}
