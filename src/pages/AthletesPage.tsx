import { AthleteSearchContainer } from '@/features/athletes';
import { Card, PageHeader } from '@/shared/ui';

export default function AthletesPage() {
  return (
    <>
      <PageHeader title="Athletes" subtitle="Server-side search: the filters live in the address bar" />
      <Card>
        <AthleteSearchContainer />
      </Card>
    </>
  );
}
