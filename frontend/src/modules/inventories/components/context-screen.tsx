'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';

import { useSession } from '@/modules/auth';
import { Alert, Badge, ErrorState, PageHeader, Spinner } from '@/shared/components/ui';
import { useApi } from '@/shared/hooks/use-api';
import { ApiError, errorMessage } from '@/shared/lib/http';

import { useContextDefinitions } from '../hooks/use-context-definitions';
import { inventoriesService as svc } from '../services/inventories.service';
import type { Answer, InventorySummary } from '../types/inventory.types';
import { EvaluationSection } from './evaluation-section';
import { RecordsSection } from './records-section';
import { VersionBadge } from './version-badge';

/** INV-01 … INV-08: captura de un contexto sobre el borrador de la unidad. */
export function ContextScreen() {
  const { unitId, context } = useParams<{ unitId: string; context: string }>();
  const { can } = useSession();
  const { definitions, error: defError } = useContextDefinitions();
  const summary = useApi<InventorySummary>(`/inventories/${unitId}`);
  const rowVersion = useRef<number | undefined>(undefined);
  const [conflict, setConflict] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, Answer | ''>>({});

  useEffect(() => {
    rowVersion.current = summary.data?.draft?.rowVersion;
  }, [summary.data]);

  /** Ejecuta una escritura con control de concurrencia (RN-14) y actualiza row_version. */
  const mutate = useCallback(async (fn: (rv: number | undefined) => Promise<{ rowVersion?: number }>) => {
    try {
      const result = await fn(rowVersion.current);
      if (result?.rowVersion !== undefined) rowVersion.current = result.rowVersion;
      setConflict(null);
      return null;
    } catch (e) {
      if (e instanceof ApiError && e.status === 409 && /modific|versi/i.test(e.message)) {
        setConflict(e.message);
      }
      const details = e instanceof ApiError && e.details && typeof e.details === 'object' ? formatDetails(e.details) : '';
      return `${errorMessage(e)}${details}`;
    }
  }, []);

  const definition = definitions?.find((d) => d.context === context);
  if (defError) return <ErrorState error={defError} />;
  if (summary.error) return <ErrorState error={summary.error} onRetry={summary.reload} />;
  if (!definition || !summary.data) return <Spinner />;

  const { draft, current, enabledContexts } = summary.data;
  const version = draft ? 'draft' : 'current';
  const viewing = draft ?? current;
  const editable = !!draft && ['EN_EDICION', 'OBSERVADO'].includes(draft.status) && can('INVENTORY:edit');
  const enabled = enabledContexts.includes(definition.context);
  const hasRecords = definition.fields.length > 0;
  const firewallBlocked =
    definition.equipmentEnabledWhen && answers[definition.equipmentEnabledWhen.question] !== definition.equipmentEnabledWhen.answer
      ? `Para registrar equipos responda "Sí" en la pregunta ${definition.equipmentEnabledWhen.question} y guarde la evaluación.`
      : null;
  const observations = summary.data.observations.filter((o) => o.context === definition.context);

  return (
    <>
      <nav className="mb-2 text-sm text-slate-500">
        <Link href="/inventarios" className="hover:underline">
          Inventarios
        </Link>{' '}
        /{' '}
        <Link href={`/inventarios/${unitId}`} className="hover:underline">
          Unidad
        </Link>{' '}
        / {definition.title}
      </nav>
      <PageHeader
        title={definition.title}
        code={definition.screen}
        description={definition.description}
        actions={
          viewing && (
            <div className="flex items-center gap-2 text-sm">
              Versión {viewing.number} <VersionBadge status={viewing.status} />
            </div>
          )
        }
      />
      {!enabled && (
        <Alert tone="warning" title="Contexto no habilitado">
          Este contexto no está habilitado para el tipo de unidad.
        </Alert>
      )}
      {!viewing && <Alert tone="info">La unidad aún no tiene inventario. Abra un borrador desde la ficha de la unidad.</Alert>}
      {viewing && !editable && (
        <Alert tone="info" className="mb-4">
          {draft
            ? `La versión está en estado "${draft.status === 'PENDIENTE_REVISION' ? 'pendiente de revisión' : draft.status}" y no se puede editar.`
            : 'Se muestra la versión aprobada vigente (solo lectura).'}
        </Alert>
      )}
      {conflict && (
        <Alert tone="error" title="Conflicto de edición (RN-14)" className="mb-4">
          {conflict}{' '}
          <button type="button" className="font-medium underline" onClick={() => window.location.reload()}>
            Recargar datos
          </button>
        </Alert>
      )}
      {observations.length > 0 && (
        <Alert tone="warning" title="Observaciones del revisor" className="mb-4">
          <ul className="list-disc pl-5">
            {observations.map((o) => (
              <li key={o.id}>{o.observation}</li>
            ))}
          </ul>
        </Alert>
      )}

      {viewing && enabled && (
        <div className="space-y-6">
          {(definition.questions.length > 0 || (hasRecords && definition.kind !== 'evaluation+aggregate')) && (
            <EvaluationSection
              key={`${viewing.id}-${definition.context}`}
              unitId={unitId}
              definition={definition}
              version={version}
              editable={editable}
              allowNotApplicable={(hasRecords && !definition.equipmentEnabledWhen) || definition.kind === 'evaluation+aggregate'}
              onAnswersChange={setAnswers}
              onSave={(body) => mutate((rv) => svc.saveEvaluation(unitId, definition.context, { ...body, rowVersion: rv }))}
            />
          )}
          {hasRecords && (
            <RecordsSection
              key={viewing.id}
              unitId={unitId}
              definition={definition}
              version={version}
              editable={editable}
              blockedReason={firewallBlocked}
              mutate={mutate}
              services={{
                createEquipment: (rv, attributes) => svc.createEquipment(unitId, { rowVersion: rv, context: definition.context, attributes }),
                createGrouped: (rv, common, items) => svc.createGrouped(unitId, { rowVersion: rv, context: definition.context, common, items }),
                updateEquipment: (rv, id, attributes) => svc.updateEquipment(unitId, id, { rowVersion: rv, attributes }),
                saveLan: (rv, aggregates) => svc.saveLan(unitId, { rowVersion: rv, aggregates }),
                createLink: (rv, attributes) => svc.createLink(unitId, { rowVersion: rv, attributes }),
                updateLink: (rv, id, attributes) => svc.updateLink(unitId, id, { rowVersion: rv, attributes }),
              }}
            />
          )}
          {!draft && current && <Badge tone="green">Versión aprobada vigente</Badge>}
        </div>
      )}
    </>
  );
}

function formatDetails(details: object): string {
  if (Array.isArray(details)) {
    const parts = details.map((d) => (typeof d === 'object' && d ? (d.message ?? d.label ?? d.field ?? JSON.stringify(d)) : String(d)));
    return parts.length ? `: ${parts.join('; ')}` : '';
  }
  const d = details as Record<string, unknown>;
  if (Array.isArray(d.codes)) return ` (${d.codes.join(', ')})`;
  if (Array.isArray(d.errors))
    return `: ${d.errors.map((x) => (typeof x === 'object' && x ? ((x as { message?: string }).message ?? JSON.stringify(x)) : String(x))).join('; ')}`;
  return '';
}
