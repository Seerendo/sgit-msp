'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';

import { useSession } from '@/modules/auth';
import type { OrgUnitDetail } from '@/modules/organizational-units';
import { Alert, Badge, Button, Card, ErrorState, PageHeader, ProgressBar, Spinner } from '@/shared/components/ui';
import { CONTEXT_LABEL, UNIT_TYPE_LABEL } from '@/shared/domain/labels';
import { useApi } from '@/shared/hooks/use-api';
import { useMutation } from '@/shared/hooks/use-mutation';
import { ApiError } from '@/shared/lib/http';
import { formatDateTime } from '@/shared/lib/format';

import { inventoriesService } from '../services/inventories.service';
import type { InventorySummary } from '../types/inventory.types';
import { VersionBadge } from './version-badge';

/** INV-00: ficha de inventario de la unidad — versiones, avance por contexto (RN-07) y envío a revisión. */
export function UnitInventoryScreen() {
  const { unitId } = useParams<{ unitId: string }>();
  const { can } = useSession();
  const unit = useApi<OrgUnitDetail>(`/units/${unitId}`);
  const summary = useApi<InventorySummary>(`/inventories/${unitId}`);
  const [pendings, setPendings] = useState<{ context: string; title: string; pending: string[] }[] | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const open = useMutation(async () => {
    await inventoriesService.openDraft(unitId);
    setNotice('Borrador abierto: se copió el contenido de la versión aprobada vigente.');
    summary.reload();
  });
  const submit = useMutation(async () => {
    setPendings(null);
    try {
      await inventoriesService.submit(unitId, summary.data!.draft!.rowVersion);
      setNotice('Inventario enviado a revisión.');
      summary.reload();
    } catch (e) {
      if (e instanceof ApiError && e.status === 422 && Array.isArray(e.details)) setPendings(e.details as typeof pendings);
      throw e;
    }
  });

  if (unit.error) return <ErrorState error={unit.error} onRetry={unit.reload} />;
  if (summary.error) return <ErrorState error={summary.error} onRetry={summary.reload} />;
  if (!unit.data || !summary.data) return <Spinner />;

  const { draft, current, progress, observations } = summary.data;
  const editableDraft = draft && ['EN_EDICION', 'OBSERVADO'].includes(draft.status);

  return (
    <>
      <nav className="mb-2 text-sm text-slate-500">
        <Link href="/inventarios" className="hover:underline">
          Inventarios
        </Link>{' '}
        / {unit.data.officialCode}
      </nav>
      <PageHeader
        title={unit.data.name}
        code="INV-00"
        description={
          <>
            {UNIT_TYPE_LABEL[unit.data.type]} · Código {unit.data.officialCode}
            {unit.data.ancestors.length > 0 && <> · {unit.data.ancestors.map((a) => a.name).join(' › ')}</>}
          </>
        }
        actions={
          <>
            {can('INVENTORY:edit') && !draft && (
              <Button onClick={() => open.run()} loading={open.pending}>
                {current ? 'Abrir nueva versión' : 'Iniciar inventario'}
              </Button>
            )}
            {can('INVENTORY:submit') && editableDraft && (
              <Button onClick={() => submit.run()} loading={submit.pending}>
                Enviar a revisión
              </Button>
            )}
            <Link
              href={`/historial?unitId=${unitId}`}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
            >
              Historial
            </Link>
          </>
        }
      />

      {notice && (
        <Alert tone="success" className="mb-4">
          {notice}
        </Alert>
      )}
      {(open.error || submit.error) && (
        <Alert tone="error" className="mb-4">
          {open.error ?? submit.error}
        </Alert>
      )}
      {pendings && (
        <Alert tone="warning" title="No se puede enviar: hay información pendiente" className="mb-4">
          <ul className="mt-1 space-y-1">
            {pendings.map((p) => (
              <li key={p.context}>
                <Link href={`/inventarios/${unitId}/${p.context}`} className="font-medium underline">
                  {p.title}
                </Link>
                : {p.pending.slice(0, 4).join(' · ')}
                {p.pending.length > 4 && ` (+${p.pending.length - 4})`}
              </li>
            ))}
          </ul>
        </Alert>
      )}
      {draft?.status === 'OBSERVADO' && observations.length > 0 && (
        <Alert tone="warning" title="Versión observada por el revisor" className="mb-4">
          <ul className="list-disc pl-5">
            {observations.map((o) => (
              <li key={o.id}>
                {o.context ? <strong>{CONTEXT_LABEL[o.context]}: </strong> : null}
                {o.observation}{' '}
                <span className="text-xs">
                  ({o.actorUsername}, {formatDateTime(o.createdAt)})
                </span>
              </li>
            ))}
          </ul>
        </Alert>
      )}

      <div className="mb-6 grid gap-4 md:grid-cols-3">
        <Card title="Versión aprobada vigente">
          {current ? (
            <div className="space-y-1 text-sm">
              <p>
                Versión {current.number} <VersionBadge status={current.status} />
              </p>
              <p className="text-slate-500">
                Aprobada {formatDateTime(current.reviewedAt)} por {current.reviewedByUsername}
              </p>
            </div>
          ) : (
            <p className="text-sm text-slate-500">Sin versión aprobada.</p>
          )}
        </Card>
        <Card title="Borrador de trabajo">
          {draft ? (
            <div className="space-y-1 text-sm">
              <p>
                Versión {draft.number} <VersionBadge status={draft.status} />
              </p>
              <p className="text-slate-500">Actualizado {formatDateTime(draft.updatedAt)}</p>
            </div>
          ) : (
            <p className="text-sm text-slate-500">No hay borrador abierto.</p>
          )}
        </Card>
        <Card title="Avance general (RN-07)">
          {progress ? (
            <>
              <ProgressBar value={progress.progress} />
              <p className="mt-2 text-xs text-slate-500">
                {progress.completed} de {progress.required} datos obligatorios completos
              </p>
            </>
          ) : (
            <p className="text-sm text-slate-500">—</p>
          )}
        </Card>
      </div>

      <Card title="Contextos del inventario">
        {!progress ? (
          <p className="text-sm text-slate-500">Inicie el inventario para registrar los contextos habilitados.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {progress.contexts.map((c) => (
              <li key={c.context} className="grid items-center gap-3 py-3 sm:grid-cols-[1fr_200px_120px]">
                <div>
                  <Link href={`/inventarios/${unitId}/${c.context}`} className="font-medium text-brand-700 hover:underline">
                    {c.title}
                  </Link>
                  <span className="ml-2 font-mono text-[11px] text-slate-400">{c.screen}</span>
                  <div className="mt-0.5 flex flex-wrap gap-1 text-xs text-slate-500">
                    {!c.enabled && <Badge>No habilitado</Badge>}
                    {c.notApplicable && <Badge tone="amber">No aplica</Badge>}
                    {c.records > 0 && <Badge tone="blue">{c.records} registro(s)</Badge>}
                    {c.pending.length > 0 && <span>{c.pending.length} pendiente(s)</span>}
                  </div>
                </div>
                {c.enabled ? <ProgressBar value={c.progress} /> : <span />}
                <Link href={`/inventarios/${unitId}/${c.context}`} className="text-right text-sm text-brand-700 hover:underline">
                  {editableDraft && can('INVENTORY:edit') ? 'Registrar' : 'Ver'} →
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
