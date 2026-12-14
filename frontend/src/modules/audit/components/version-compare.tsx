'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';

import {
  ANSWER_LABEL,
  displayValue,
  useContextDefinitions,
  VersionBadge,
  type ContextDiff,
  type FieldSpec,
  type VersionComparison,
} from '@/modules/inventories';
import { Alert, Badge, Card, ErrorState, PageHeader, Spinner } from '@/shared/components/ui';
import { useApi } from '@/shared/hooks/use-api';
import { formatDateTime } from '@/shared/lib/format';

/** HIS-01 "Comparar": qué cambió de una versión a otra de la misma unidad. */
export function VersionCompare() {
  const params = useSearchParams();
  const from = params.get('from');
  const to = params.get('to');
  const { data, error, reload } = useApi<VersionComparison>(from && to ? `/inventories/versions/${from}/compare/${to}` : null);
  const { definitions } = useContextDefinitions();

  if (!from || !to) return <Alert tone="warning">Seleccione dos versiones en el historial para compararlas.</Alert>;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data || !definitions) return <Spinner />;

  const changed = data.contexts.filter((c) => c.changed);
  return (
    <>
      <nav className="mb-2 text-sm text-slate-500">
        <Link href={`/historial?unitId=${data.from.unitId}`} className="hover:underline">
          Historial
        </Link>{' '}
        / Comparar versión {data.from.number} con {data.to.number}
      </nav>
      <PageHeader
        title={`Comparar versión ${data.from.number} → ${data.to.number}`}
        code="HIS-01"
        description="Cambios en respuestas, registros y campos entre ambas versiones. Las versiones no se modifican."
      />
      <div className="mb-4 grid gap-3 md:grid-cols-2">
        {[
          ['Desde', data.from],
          ['Hasta', data.to],
        ].map(([label, v]) => {
          const version = v as VersionComparison['from'];
          return (
            <Card key={label as string} title={`${label}: versión ${version.number}`} actions={<VersionBadge status={version.status} />}>
              <p className="text-sm text-slate-600">
                Creada {formatDateTime(version.createdAt)} · {version.createdByUsername ?? '—'}
                {version.reviewedAt && (
                  <>
                    <br />
                    Revisada {formatDateTime(version.reviewedAt)} · {version.reviewedByUsername}
                  </>
                )}
              </p>
            </Card>
          );
        })}
      </div>
      {changed.length === 0 ? (
        <Alert tone="success">Las dos versiones tienen el mismo contenido.</Alert>
      ) : (
        <div className="space-y-4">
          {changed.map((c) => (
            <ContextDiffCard key={c.context} diff={c} fields={definitions.find((d) => d.context === c.context)?.fields ?? []} />
          ))}
        </div>
      )}
    </>
  );
}

function ContextDiffCard({ diff, fields }: { diff: ContextDiff; fields: FieldSpec[] }) {
  const labels = diff.catalogLabels;
  const fieldOf = (key: string) => fields.find((f) => f.key === key);
  const show = (key: string, value: unknown) => {
    const f = fieldOf(key);
    return f ? displayValue(f, value, labels) : value == null ? '—' : String(value);
  };
  const summary = (attrs: Record<string, unknown>) =>
    fields
      .filter((f) => !['code', 'ownerId'].includes(f.key) && attrs[f.key] != null && attrs[f.key] !== '')
      .slice(0, 4)
      .map((f) => `${f.label}: ${displayValue(f, attrs[f.key], labels)}`)
      .join(' · ');
  const { added, removed, changed } = diff.items;

  return (
    <Card
      title={diff.title}
      actions={
        <span className="flex gap-1">
          {added.length > 0 && <Badge tone="green">+{added.length}</Badge>}
          {removed.length > 0 && <Badge tone="red">−{removed.length}</Badge>}
          {changed.length > 0 && <Badge tone="amber">{changed.length} modificados</Badge>}
        </span>
      }
    >
      <div className="space-y-3 text-sm">
        {diff.notApplicable && (
          <p>
            <strong>No aplica:</strong> {diff.notApplicable.from.notApplicable ? 'Sí' : 'No'} → {diff.notApplicable.to.notApplicable ? 'Sí' : 'No'}
            {diff.notApplicable.to.justification && <span className="text-slate-500"> ({diff.notApplicable.to.justification})</span>}
          </p>
        )}
        {diff.answers.length > 0 && (
          <ul className="space-y-1">
            {diff.answers.map((a) => (
              <li key={a.questionCode} className="flex flex-wrap gap-2">
                <span className="w-8 font-mono text-[11px] text-slate-400">{a.questionCode}</span>
                <span className="flex-1">{a.label}</span>
                <Change from={a.from ? ANSWER_LABEL[a.from.answer] : 'Sin respuesta'} to={a.to ? ANSWER_LABEL[a.to.answer] : 'Sin respuesta'} />
              </li>
            ))}
          </ul>
        )}
        {added.map((i) => (
          <p key={`a-${i.key}`} className="rounded border-l-4 border-emerald-400 bg-emerald-50 px-3 py-1.5">
            <strong>Agregado</strong> <span className="font-mono text-xs">{itemLabel(i.label, i.attributes, show)}</span>
            <span className="text-slate-600"> {summary(i.attributes)}</span>
          </p>
        ))}
        {removed.map((i) => (
          <p key={`r-${i.key}`} className="rounded border-l-4 border-red-400 bg-red-50 px-3 py-1.5">
            <strong>Quitado</strong> <span className="font-mono text-xs">{itemLabel(i.label, i.attributes, show)}</span>
            <span className="text-slate-600"> {summary(i.attributes)}</span>
          </p>
        ))}
        {changed.map((i) => (
          <div key={`c-${i.key}`} className="rounded border-l-4 border-amber-400 bg-amber-50 px-3 py-1.5">
            <strong>Modificado</strong> <span className="font-mono text-xs">{i.label}</span>
            <ul className="mt-1 space-y-0.5">
              {i.fields.map((f) => (
                <li key={f.field} className="flex flex-wrap gap-2">
                  <span className="min-w-48 text-slate-600">{f.label}</span>
                  <Change from={show(f.field, f.from)} to={show(f.field, f.to)} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Card>
  );
}

/** Los agregados LAN no tienen código: se identifican por categoría y estado. */
function itemLabel(label: string, attrs: Record<string, unknown>, show: (key: string, value: unknown) => string) {
  return label === 'Agregado LAN' ? `${show('categoryId', attrs.categoryId)} · ${show('statusId', attrs.statusId)}` : label;
}

function Change({ from, to }: { from: string; to: string }) {
  return (
    <span>
      <span className="text-red-700 line-through">{from}</span> → <strong className="text-emerald-800">{to}</strong>
    </span>
  );
}
