'use client';

import Link from 'next/link';
import { useState } from 'react';

import { useSession } from '@/modules/auth';
import { Badge, Button, DataTable, ErrorState, Input, PageHeader, Pagination, Select, Spinner } from '@/shared/components/ui';
import { UNIT_TYPE_LABEL, type UnitType } from '@/shared/domain/labels';
import { useApi } from '@/shared/hooks/use-api';
import { useDebounced } from '@/shared/hooks/use-debounced';
import type { Paginated } from '@/shared/types/api';

import type { OrgUnit } from '../types/unit.types';
import { UnitFormModal } from './unit-form-modal';

/** ORG-01: consulta de la estructura organizacional dentro del alcance del usuario. */
export function UnitsScreen() {
  const { can } = useSession();
  const [type, setType] = useState<UnitType | ''>('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<OrgUnit | 'new' | null>(null);
  const term = useDebounced(search);
  const { data, loading, error, reload } = useApi<Paginated<OrgUnit>>('/units', { type, search: term, page, size: 20 });

  return (
    <>
      <PageHeader
        title="Unidades organizacionales"
        code="ORG-01"
        description="MSP → Planta Central / Dirección Provincial → Oficina Técnica → Establecimiento de salud."
        actions={can('ORG_UNITS:create') && <Button onClick={() => setEditing('new')}>Nueva unidad</Button>}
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
              rows={data.items}
              rowKey={(u) => u.id}
              columns={[
                { key: 'code', header: 'Código', render: (u) => <span className="font-mono text-xs">{u.officialCode}</span> },
                {
                  key: 'name',
                  header: 'Nombre',
                  render: (u) => (
                    <span>
                      {u.name} {u.isDemo && <Badge tone="violet">Demo</Badge>}
                    </span>
                  ),
                },
                { key: 'type', header: 'Tipo', render: (u) => UNIT_TYPE_LABEL[u.type] },
                { key: 'parent', header: 'Unidad superior', render: (u) => u.parentName ?? '—' },
                { key: 'active', header: 'Estado', render: (u) => <Badge tone={u.active ? 'green' : 'slate'}>{u.active ? 'Activa' : 'Inactiva'}</Badge> },
                {
                  key: 'actions',
                  header: '',
                  className: 'text-right',
                  render: (u) => (
                    <div className="flex justify-end gap-1">
                      {can('INVENTORY:view') && (
                        <Link href={`/inventarios/${u.id}`} className="rounded px-2 py-1 text-xs text-brand-700 hover:bg-brand-50">
                          Inventario
                        </Link>
                      )}
                      {can('ORG_UNITS:edit') && (
                        <Button size="sm" variant="ghost" onClick={() => setEditing(u)}>
                          Editar
                        </Button>
                      )}
                    </div>
                  ),
                },
              ]}
            />
            <Pagination page={data.page} totalPages={data.totalPages} totalCount={data.totalCount} onChange={setPage} />
          </>
        )
      )}
      {editing && (
        <UnitFormModal
          unit={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            reload();
          }}
        />
      )}
    </>
  );
}
