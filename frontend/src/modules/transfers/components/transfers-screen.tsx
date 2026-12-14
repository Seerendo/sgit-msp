'use client';

import { useState } from 'react';

import { useSession } from '@/modules/auth';
import { Alert, Badge, Button, DataTable, ErrorState, Modal, PageHeader, Pagination, Select, Spinner, Textarea } from '@/shared/components/ui';
import { TRANSFER_STATUS, type TransferStatus } from '@/shared/domain/labels';
import { useApi } from '@/shared/hooks/use-api';
import { useMutation } from '@/shared/hooks/use-mutation';
import { formatDate, formatDateTime } from '@/shared/lib/format';
import type { Paginated } from '@/shared/types/api';

import { transfersService } from '../services/transfers.service';
import type { Transfer } from '../types/transfer.types';
import { TransferRequestModal } from './transfer-request-modal';

/** TRA-01 / TRA-02: solicitudes de traslado y confirmación de recepción en la unidad destino. */
export function TransfersScreen() {
  const { user, can } = useSession();
  const [status, setStatus] = useState<TransferStatus | ''>('');
  const [direction, setDirection] = useState<'' | 'in' | 'out'>('');
  const [page, setPage] = useState(1);
  const [requesting, setRequesting] = useState(false);
  const [receiving, setReceiving] = useState<Transfer | null>(null);
  const [notes, setNotes] = useState('');
  const { data, error, loading, reload } = useApi<Paginated<Transfer>>('/transfers', { status, direction, page });

  const receive = useMutation(async () => {
    await transfersService.receive(receiving!.id, notes.trim() || undefined);
    setReceiving(null);
    setNotes('');
    reload();
  });
  const cancel = useMutation(async (t: Transfer) => {
    await transfersService.cancel(t.id);
    reload();
  });
  const canReceive = (t: Transfer) => t.status === 'SOLICITADO' && can('TRANSFER:approve') && (user.profile === 'ADMIN' || user.unitIds.includes(t.destinationUnitId));

  return (
    <>
      <PageHeader
        title="Traslados"
        code="TRA-01"
        description="El equipo conserva su identificación; sale del origen y entra al destino solo al confirmar la recepción."
        actions={can('TRANSFER:create') && <Button onClick={() => setRequesting(true)}>Solicitar traslado</Button>}
      />
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Select value={status} placeholder="Todos los estados" onChange={(e) => (setStatus(e.target.value as TransferStatus), setPage(1))}>
          {(Object.keys(TRANSFER_STATUS) as TransferStatus[]).map((s) => (
            <option key={s} value={s}>
              {TRANSFER_STATUS[s].label}
            </option>
          ))}
        </Select>
        <Select value={direction} placeholder="Entrantes y salientes" onChange={(e) => (setDirection(e.target.value as 'in' | 'out'), setPage(1))}>
          <option value="in">Entrantes (mis unidades destino)</option>
          <option value="out">Salientes (mis unidades origen)</option>
        </Select>
      </div>
      {cancel.error && <Alert tone="error" className="mb-3">{cancel.error}</Alert>}
      {error && <ErrorState error={error} onRetry={reload} />}
      {loading && !data ? (
        <Spinner />
      ) : (
        data && (
          <>
            <DataTable<Transfer>
              rows={data.items}
              rowKey={(t) => t.id}
              empty="No hay traslados registrados."
              columns={[
                { key: 'code', header: 'Equipo', render: (t) => <span className="font-mono text-xs">{t.equipmentCode}</span> },
                { key: 'origin', header: 'Origen', render: (t) => t.originUnit?.name ?? t.originUnitId },
                { key: 'dest', header: 'Destino', render: (t) => t.destinationUnit?.name ?? t.destinationUnitId },
                { key: 'date', header: 'Fecha', render: (t) => formatDate(t.transferDate) },
                { key: 'reason', header: 'Motivo', render: (t) => t.reason ?? '—' },
                { key: 'status', header: 'Estado', render: (t) => <Badge tone={TRANSFER_STATUS[t.status].tone}>{TRANSFER_STATUS[t.status].label}</Badge> },
                {
                  key: 'who',
                  header: 'Responsables',
                  render: (t) => (
                    <span className="text-xs text-slate-500">
                      Solicitó {t.requestedByUsername}
                      {t.receivedByUsername && (
                        <>
                          <br />
                          Recibió {t.receivedByUsername} ({formatDateTime(t.receivedAt)})
                        </>
                      )}
                    </span>
                  ),
                },
                {
                  key: 'actions',
                  header: '',
                  className: 'text-right',
                  render: (t) =>
                    t.status === 'SOLICITADO' && (
                      <div className="flex justify-end gap-1">
                        {canReceive(t) && (
                          <Button size="sm" onClick={() => setReceiving(t)}>
                            Recibir
                          </Button>
                        )}
                        {t.requestedByUsername === user.username && (
                          <Button size="sm" variant="ghost" onClick={() => cancel.run(t)}>
                            Cancelar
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
      {requesting && (
        <TransferRequestModal
          onClose={() => setRequesting(false)}
          onSaved={() => {
            setRequesting(false);
            reload();
          }}
        />
      )}
      <Modal
        open={!!receiving}
        title="Confirmar recepción (TRA-02)"
        onClose={() => setReceiving(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setReceiving(null)}>
              Cancelar
            </Button>
            <Button onClick={() => receive.run()} loading={receive.pending}>
              Confirmar recepción
            </Button>
          </>
        }
      >
        {receive.error && <Alert tone="error" className="mb-3">{receive.error}</Alert>}
        <p className="mb-3 text-sm text-slate-700">
          El equipo <strong>{receiving?.equipmentCode}</strong> pasará del borrador de <strong>{receiving?.originUnit?.name}</strong> al borrador de{' '}
          <strong>{receiving?.destinationUnit?.name}</strong>.
        </p>
        <Textarea placeholder="Observaciones de recepción (opcional)" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </Modal>
    </>
  );
}
