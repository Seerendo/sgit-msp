'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';

import { VersionBadge, VersionContent, type VersionDetail } from '@/modules/inventories';
import { Alert, ErrorState, PageHeader, Spinner } from '@/shared/components/ui';
import { CONTEXT_LABEL } from '@/shared/domain/labels';
import { useApi } from '@/shared/hooks/use-api';
import { formatDateTime } from '@/shared/lib/format';

/** HIS-01 (detalle): contenido de una versión histórica, aprobada o en curso. */
export function VersionHistoryDetail() {
  const { versionId } = useParams<{ versionId: string }>();
  const { data, error, reload } = useApi<VersionDetail>(`/inventories/versions/${versionId}`);
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return <Spinner />;
  const v = data.version;
  return (
    <>
      <nav className="mb-2 text-sm text-slate-500">
        <Link href={`/historial?unitId=${v.unitId}`} className="hover:underline">
          Historial
        </Link>{' '}
        / Versión {v.number}
      </nav>
      <PageHeader
        title={`Versión ${v.number}`}
        code="HIS-01"
        description={
          <>
            <VersionBadge status={v.status} /> · Creada {formatDateTime(v.createdAt)} · Revisada {formatDateTime(v.reviewedAt)}
          </>
        }
      />
      {data.observations.length > 0 && (
        <Alert tone="warning" title="Observaciones de revisión" className="mb-4">
          <ul className="list-disc pl-5">
            {data.observations.map((o) => (
              <li key={o.id}>
                {o.context && <strong>{CONTEXT_LABEL[o.context]}: </strong>}
                {o.observation} ({o.actorUsername}, {formatDateTime(o.createdAt)})
              </li>
            ))}
          </ul>
        </Alert>
      )}
      <VersionContent detail={data} />
    </>
  );
}
