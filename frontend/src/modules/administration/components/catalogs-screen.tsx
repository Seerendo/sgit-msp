'use client';

import { useState } from 'react';

import { catalogsService, type Catalog, type CatalogItem, type CatalogRequest } from '@/modules/catalogs';
import { Alert, Badge, Button, Card, DataTable, ErrorState, Input, PageHeader, Select, Spinner } from '@/shared/components/ui';
import { useApi } from '@/shared/hooks/use-api';
import { useMutation } from '@/shared/hooks/use-mutation';
import { formatDateTime } from '@/shared/lib/format';

import { AdminTabs } from './admin-tabs';

/** ADM-04: catálogos institucionales y tecnológicos (sin duplicados, RN-12) y solicitudes de nuevos valores. */
export function CatalogsScreen() {
  const catalogs = useApi<Catalog[]>('/catalogs');
  const [code, setCode] = useState('');
  const [parent, setParent] = useState('');
  const [name, setName] = useState('');
  const current = catalogs.data?.find((c) => c.code === code);
  const items = useApi<CatalogItem[]>(code ? `/catalogs/${code}/items` : null, { includeInactive: true, parentItemId: current?.parentCatalogCode ? parent || undefined : undefined });
  const parents = useApi<CatalogItem[]>(current?.parentCatalogCode ? `/catalogs/${current.parentCatalogCode}/items` : null);
  const requests = useApi<CatalogRequest[]>('/catalogs/requests', { status: 'PENDIENTE' });

  const add = useMutation(async () => {
    await catalogsService.createItem(code, name.trim(), parent || undefined);
    setName('');
    items.reload();
  });
  const toggle = useMutation(async (item: CatalogItem) => {
    await catalogsService.updateItem(item.id, { active: !item.active });
    items.reload();
  });
  const resolve = useMutation(async (r: CatalogRequest, approve: boolean) => {
    await catalogsService.resolveRequest(r.id, approve);
    requests.reload();
  });

  if (catalogs.error) return <ErrorState error={catalogs.error} onRetry={catalogs.reload} />;
  return (
    <>
      <PageHeader title="Administración" code="ADM-04" />
      <AdminTabs />
      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <Card
          title={
            <Select value={code} placeholder="Seleccione un catálogo…" onChange={(e) => (setCode(e.target.value), setParent(''))} className="w-72">
              {(catalogs.data ?? []).map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </Select>
          }
          actions={current && <Badge tone={current.kind === 'INSTITUCIONAL' ? 'blue' : 'violet'}>{current.kind === 'INSTITUCIONAL' ? 'Institucional' : 'Tecnológico'}</Badge>}
        >
          {!code ? (
            <p className="text-sm text-slate-500">Seleccione un catálogo para administrar sus valores.</p>
          ) : (
            <>
              <div className="mb-4 flex flex-wrap gap-2">
                {current?.parentCatalogCode && (
                  <Select value={parent} placeholder="Valor superior…" onChange={(e) => setParent(e.target.value)} className="w-56">
                    {(parents.data ?? []).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </Select>
                )}
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nuevo valor" maxLength={150} className="w-64" />
                <Button onClick={() => add.run()} loading={add.pending} disabled={!name.trim() || (!!current?.parentCatalogCode && !parent)}>
                  Agregar
                </Button>
              </div>
              {(add.error || toggle.error) && <Alert tone="error" className="mb-3">{add.error ?? toggle.error}</Alert>}
              {items.loading && !items.data ? (
                <Spinner />
              ) : (
                <DataTable<CatalogItem>
                  rows={items.data ?? []}
                  rowKey={(i) => i.id}
                  empty="El catálogo no tiene valores."
                  columns={[
                    { key: 'name', header: 'Valor', render: (i) => i.name },
                    { key: 'active', header: 'Estado', render: (i) => <Badge tone={i.active ? 'green' : 'slate'}>{i.active ? 'Activo' : 'Inactivo'}</Badge> },
                    {
                      key: 'actions',
                      header: '',
                      className: 'text-right',
                      render: (i) => (
                        <Button size="sm" variant="ghost" onClick={() => toggle.run(i)}>
                          {i.active ? 'Desactivar' : 'Activar'}
                        </Button>
                      ),
                    },
                  ]}
                />
              )}
            </>
          )}
        </Card>
        <Card title={`Solicitudes pendientes (${requests.data?.length ?? 0})`}>
          {resolve.error && <Alert tone="error" className="mb-3">{resolve.error}</Alert>}
          {!requests.data?.length ? (
            <p className="text-sm text-slate-500">No hay solicitudes pendientes.</p>
          ) : (
            <ul className="space-y-3">
              {requests.data.map((r) => (
                <li key={r.id} className="rounded border border-slate-200 p-3 text-sm">
                  <p className="font-medium">{r.proposedValue}</p>
                  <p className="text-xs text-slate-500">
                    {catalogs.data?.find((c) => c.code === r.catalogCode)?.name ?? r.catalogCode} · {r.requestedByUsername} · {formatDateTime(r.createdAt)}
                  </p>
                  {r.reason && <p className="mt-1 text-xs text-slate-600">{r.reason}</p>}
                  <div className="mt-2 flex gap-2">
                    <Button size="sm" onClick={() => resolve.run(r, true)}>
                      Aprobar
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => resolve.run(r, false)}>
                      Rechazar
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
