'use client';

import Link from 'next/link';
import { useState } from 'react';

import type { OrgUnit } from '@/modules/organizational-units';
import { Badge, DataTable, ErrorState, Input, PageHeader, Pagination, Select, Spinner } from '@/shared/components/ui';
import { UNIT_TYPE_LABEL, type UnitType } from '@/shared/domain/labels';
import { useApi } from '@/shared/hooks/use-api';
import { useDebounced } from '@/shared/hooks/use-debounced';
import type { Paginated } from '@/shared/types/api';

/** INV-00 (selección): unidades autorizadas del usuario para registrar o consultar su inventario. */
export function InventoriesHome() {
  const [search, setSearch] = useState('');
  const [type, setType] = useState<UnitType | ''>('');
  const [page, setPage] = useState(1);
  const term = useDebounced(search);
  const { data, error, loading, reload } = useApi<Paginated<OrgUnit>>('/units', { search: term, type, page, size: 20, onlyAssigned: true });

  return (
    <>
      <PageHeader
        title="Inventarios"
        code="INV-00"
        description="Seleccione una unidad autorizada para registrar o consultar su inventario tecnológico."
      />
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Input placeholder="Buscar por código oficial o nombre…" value={search} onChange={(e) => (setSearch(e.target.value), setPage(1))} />
        <Select value={type} placeholder="Todos los tipos" onChange={(e) => (setType(e.target.value as UnitType), setPage(1))}>
          {(Object.keys(UNIT_TYPE_LABEL) as UnitType[]).map((t) => (
            <option key={t} value={t}>
              {UNIT_TYPE_LABEL[t]}
            </option>
          ))}
        </Select>
      </div>
      {error && <ErrorState error={error} onRetry={reload} />}
      {loading && !data ? (
        <Spinner />
      ) : (
        data && (
          <>
            <DataTable<OrgUnit>
              rows={data.items.filter((u) => u.active)}
              rowKey={(u) => u.id}
              empty="No tiene unidades asignadas. Solicite la asignación al administrador."
              columns={[
                { key: 'code', header: 'Código', render: (u) => <span className="font-mono text-xs">{u.officialCode}</span> },
                {
                  key: 'name',
                  header: 'Unidad',
                  render: (u) => (
                    <Link href={`/inventarios/${u.id}`} className="font-medium text-brand-700 hover:underline">
                      {u.name}
                    </Link>
                  ),
                },
                { key: 'type', header: 'Tipo', render: (u) => UNIT_TYPE_LABEL[u.type] },
                { key: 'parent', header: 'Unidad superior', render: (u) => u.parentName ?? '—' },
                { key: 'demo', header: '', render: (u) => (u.isDemo ? <Badge tone="violet">Demo</Badge> : null) },
              ]}
            />
            <Pagination page={data.page} totalPages={data.totalPages} totalCount={data.totalCount} onChange={setPage} />
          </>
        )
      )}
    </>
  );
}
