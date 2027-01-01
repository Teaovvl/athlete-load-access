import { PermissionMatrix } from '@/features/admin';
import { Card } from '@/shared/ui';

export default function RolesPage() {
  return (
    <Card title="Role and permission specification">
      <p className="hint">
        The guards, the navigation and the mock API all read this one table (src/core/auth/permissions.ts).
      </p>
      <PermissionMatrix />
    </Card>
  );
}
