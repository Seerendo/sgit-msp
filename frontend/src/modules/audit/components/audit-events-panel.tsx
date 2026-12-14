'use client';

import { useState } from 'react';

import { Button, DataTable, ErrorState, Input, Modal, Pagination, Select, Spinner } from '@/shared/components/ui';
import { useApi } from '@/shared/hooks/use-api';
import { useDebounced } from '@/shared/hooks/use-debounced';
import { formatDateTime } from '@/shared/lib/format';
import type { Paginated } from '@/shared/types/api';

interface AuditEvent {
  id: string;
  occurredAt: string;
  actorUsername: string;
  action: string;
  entity: string;
  entityId: string | null;
  unitId: string | null;
  before: unknown;
  after: unknown;
  source: string;
}

/** AUD-01: eventos de auditoría filtrables por usuario, acción, unidad y fechas. */
export function AuditEventsPanel({ unitId }: { unitId: string }) {
  const [actor, setActor] = useState('');
  const [action, setAction] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<AuditEvent | null>(null);
  const actorTerm = useDebounced(actor);
  const actions = useApi<string[]>('/audit/actions');
  const { data, error, loading, reload } = useApi<Paginated<AuditEvent>>('/audit/events', {
    unitId: unitId || undefined,
    actor: actorTerm || undefined,
    action: action || undefined,
    from: from ? new Date(`${from}T00:00:00`).toISOString() : undefined,
    to: to ? new Date(`${to}T23:59:59`).toISOString() : undefined,
    page,
    size: 25,
  });

  return (
    <>
      <div className="mb-4 grid gap-3 sm:grid-cols-4">
        <Input placeholder="Usuario" value={actor} onChange={(e) => (setActor(e.target.value), setPage(1))} />
        <Select value={action} placeholder="Todas las acciones" onChange={(e) => (setAction(e.target.value), setPage(1))}>
          {(actions.data ?? []).map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </Select>
        <Input type="date" value={from} onChange={(e) => (setFrom(e.target.value), setPage(1))} aria-label="Desde" />
        <Input type="date" value={to} onChange={(e) => (setTo(e.target.value), setPage(1))} aria-label="Hasta" />
      </div>
      {error && <ErrorState error={error} onRetry={reload} />}
      {loading && !data ? (
        <Spinner />
      ) : (
        data && (
          <>
            <DataTable<AuditEvent>
              rows={data.items}
              rowKey={(e) => e.id}
              empty="Sin eventos para los filtros seleccionados."
              columns={[
                { key: 'at', header: 'Fecha', render: (e) => formatDateTime(e.occurredAt) },
                { key: 'actor', header: 'Usuario', render: (e) => e.actorUsername },
                { key: 'action', header: 'Acción', render: (e) => <span className="font-mono text-xs">{e.action}</span> },
                { key: 'entity', header: 'Entidad', render: (e) => e.entity },
                { key: 'source', header: 'Origen', render: (e) => <span className="text-xs text-slate-500">{e.source}</span> },
                {
                  key: 'detail',
                  header: '',
                  className: 'text-right',
                  render: (e) =>
                    (e.before != null || e.after != null) && (
                      <Button size="sm" variant="ghost" onClick={() => setSelected(e)}>
                        Detalle
                      </Button>
                    ),
                },
              ]}
            />
            <Pagination page={data.page} totalPages={data.totalPages} totalCount={data.totalCount} onChange={setPage} />
          </>
        )
      )}
      <Modal open={!!selected} title={`Evento ${selected?.action ?? ''}`} onClose={() => setSelected(null)} wide>
        {selected && (
          <div className="grid gap-4 md:grid-cols-2">
            {(['before', 'after'] as const).map((k) => (
              <div key={k}>
                <p className="mb-1 text-xs font-semibold uppercase text-slate-500">{k === 'before' ? 'Antes' : 'Después'}</p>
                <pre className="max-h-96 overflow-auto rounded bg-slate-900 p-3 text-xs text-slate-100">{JSON.stringify(selected[k], null, 2) ?? '—'}</pre>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </>
  );
}
