'use client';

import Link from 'next/link';
import { useState } from 'react';

import { DataTable, ErrorState, PageHeader, Pagination, Spinner } from '@/shared/components/ui';
import { useApi } from '@/shared/hooks/use-api';
import { formatDateTime } from '@/shared/lib/format';
import type { Paginated } from '@/shared/types/api';

import type { PendingReview } from '../services/reviews.service';

/** REV-01: bandeja de inventarios pendientes de revisión dentro del alcance del supervisor. */
export function PendingReviewsScreen() {
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useApi<Paginated<PendingReview>>('/reviews/pending', { page });

  return (
    <>
      <PageHeader title="Revisión y aprobación" code="REV-01" description="Inventarios enviados a revisión, ordenados por fecha de envío." />
      {error && <ErrorState error={error} onRetry={reload} />}
      {loading && !data ? (
        <Spinner />
      ) : (
        data && (
          <>
            <DataTable<PendingReview>
              rows={data.items}
              rowKey={(v) => v.id}
              empty="No hay inventarios pendientes de revisión."
              columns={[
                { key: 'unit', header: 'Unidad', render: (v) => (v.unit ? `${v.unit.officialCode} — ${v.unit.name}` : v.unitId) },
                { key: 'version', header: 'Versión', render: (v) => v.number },
                { key: 'by', header: 'Enviado por', render: (v) => v.submittedByUsername ?? '—' },
                { key: 'at', header: 'Fecha de envío', render: (v) => formatDateTime(v.submittedAt) },
                {
                  key: 'go',
                  header: '',
                  className: 'text-right',
                  render: (v) => (
                    <Link href={`/revision/${v.id}`} className="text-sm font-medium text-brand-700 hover:underline">
                      Revisar →
                    </Link>
                  ),
                },
              ]}
            />
            <Pagination page={data.page} totalPages={data.totalPages} totalCount={data.totalCount} onChange={setPage} />
          </>
        )
      )}
    </>
  );
}
