'use client';

import Link from 'next/link';
import { useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

import { useSession } from '@/modules/auth';
import { VersionBadge, type InventoryVersion } from '@/modules/inventories';
import { UnitPicker } from '@/modules/organizational-units';
import { Button, DataTable, ErrorState, Field, PageHeader, Spinner } from '@/shared/components/ui';
import { useApi } from '@/shared/hooks/use-api';
import { cn, formatDateTime } from '@/shared/lib/format';

import { AuditEventsPanel } from './audit-events-panel';

/** HIS-01 (versiones por unidad) y AUD-01 (bitácora de auditoría). */
export function HistoryScreen() {
  const { can } = useSession();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const tab = params.get('tab') === 'auditoria' ? 'auditoria' : 'versiones';
  const unitId = params.get('unitId') ?? '';
  const setParam = (patch: Record<string, string>) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    router.replace(`${pathname}?${next.toString()}`);
  };

  return (
    <>
      <PageHeader
        title="Historial y auditoría"
        code={tab === 'versiones' ? 'HIS-01' : 'AUD-01'}
        description="Las versiones aprobadas se conservan; la auditoría es de solo lectura."
      />
      <div className="mb-4 flex gap-1 border-b border-slate-200">
        {[['versiones', 'Versiones del inventario'], ...(can('AUDIT:view') ? [['auditoria', 'Bitácora de auditoría']] : [])].map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setParam({ tab: key === 'versiones' ? '' : key })}
            className={cn(
              '-mb-px border-b-2 px-4 py-2 text-sm',
              tab === key ? 'border-brand-600 font-semibold text-brand-700' : 'border-transparent text-slate-600 hover:text-slate-900',
            )}
          >
            {label}
          </button>
        ))}
      </div>
      <Field label="Unidad" className="mb-4 max-w-3xl">
        <UnitPicker
          value={unitId}
          onChange={(id) => setParam({ unitId: id })}
          placeholder={tab === 'auditoria' ? 'Todas las unidades' : 'Seleccione una unidad'}
        />
      </Field>
      {tab === 'versiones' ? <VersionsList unitId={unitId} /> : <AuditEventsPanel unitId={unitId} />}
    </>
  );
}

function VersionsList({ unitId }: { unitId: string }) {
  const { data, error, loading, reload } = useApi<InventoryVersion[]>(unitId ? `/inventories/${unitId}/versions` : null);
  const router = useRouter();
  // Selección para "Comparar" (máximo dos; la más reciente se vuelve la de destino)
  const [selected, setSelected] = useState<string[]>([]);
  if (!unitId) return <p className="text-sm text-slate-500">Seleccione una unidad para ver sus versiones.</p>;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (loading || !data) return <Spinner />;
  const picked = data.filter((v) => selected.includes(v.id)).sort((a, b) => a.number - b.number);
  const toggle = (id: string) => setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id].slice(-2)));
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-3 text-sm text-slate-600">
        <span>Marque dos versiones para ver sus diferencias.</span>
        <Button size="sm" disabled={picked.length !== 2} onClick={() => router.push(`/historial/comparar?from=${picked[0].id}&to=${picked[1].id}`)}>
          {picked.length === 2 ? `Comparar versión ${picked[0].number} con ${picked[1].number}` : 'Comparar'}
        </Button>
      </div>
      <DataTable<InventoryVersion>
        rows={data}
        rowKey={(v) => v.id}
        empty="La unidad no tiene versiones de inventario."
        columns={[
          {
            key: 'pick',
            header: '',
            render: (v) => (
              <input
                type="checkbox"
                aria-label={`Seleccionar versión ${v.number} para comparar`}
                checked={selected.includes(v.id)}
                onChange={() => toggle(v.id)}
              />
            ),
          },
          { key: 'n', header: 'Versión', render: (v) => <strong>{v.number}</strong> },
          {
            key: 'status',
            header: 'Estado',
            render: (v) => (
              <span className="flex items-center gap-1">
                <VersionBadge status={v.status} /> {v.isCurrent && <span className="text-xs text-emerald-700">Vigente</span>}
              </span>
            ),
          },
          { key: 'created', header: 'Creada', render: (v) => `${formatDateTime(v.createdAt)} · ${v.createdByUsername ?? '—'}` },
          {
            key: 'submitted',
            header: 'Enviada',
            render: (v) => (v.submittedAt ? `${formatDateTime(v.submittedAt)} · ${v.submittedByUsername}` : '—'),
          },
          { key: 'reviewed', header: 'Revisada', render: (v) => (v.reviewedAt ? `${formatDateTime(v.reviewedAt)} · ${v.reviewedByUsername}` : '—') },
          {
            key: 'go',
            header: '',
            className: 'text-right',
            render: (v) => (
              <Link href={`/historial/versiones/${v.id}`} className="text-sm text-brand-700 hover:underline">
                Ver detalle →
              </Link>
            ),
          },
        ]}
      />
    </>
  );
}
