import { Badge } from '@/shared/components/ui';
import { VERSION_STATUS, type VersionStatus } from '@/shared/domain/labels';

export function VersionBadge({ status }: { status: VersionStatus }) {
  const s = VERSION_STATUS[status];
  return <Badge tone={s?.tone ?? 'slate'}>{s?.label ?? status}</Badge>;
}
