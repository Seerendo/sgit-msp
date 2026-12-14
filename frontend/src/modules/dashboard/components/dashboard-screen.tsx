'use client';

import Link from 'next/link';

import { useSession } from '@/modules/auth';
import { Card, ErrorState, PageHeader, Spinner, StatCard } from '@/shared/components/ui';
import { CONTEXT_LABEL, VERSION_STATUS, type VersionStatus } from '@/shared/domain/labels';
import { useApi } from '@/shared/hooks/use-api';

interface DashboardData {
  units: number | null;
  inventoriesByStatus: Partial<Record<VersionStatus, number>>;
  equipmentByContext: Record<string, number>;
  averageProgress: number;
}

function BarList({ rows }: { rows: { label: string; value: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length) return <p className="text-sm text-slate-500">Sin datos registrados.</p>;
  return (
    <ul className="space-y-2">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[180px_1fr_48px] items-center gap-3 text-sm">
          <span className="truncate text-slate-700">{r.label}</span>
          <span className="h-2.5 rounded-full bg-slate-100">
            <span className="block h-full rounded-full bg-brand-500" style={{ width: `${(r.value / max) * 100}%` }} />
          </span>
          <span className="text-right font-medium tabular-nums">{r.value}</span>
        </li>
      ))}
    </ul>
  );
}

/** INI-01: indicadores calculados solo sobre las unidades autorizadas del usuario. */
export function DashboardScreen() {
  const { user, can } = useSession();
  const { data, error, loading, reload } = useApi<DashboardData>('/inventories/dashboard');

  return (
    <>
      <PageHeader title={`Bienvenido, ${user.fullName}`} code="INI-01" description="Resumen del estado de los inventarios tecnológicos en su alcance." />
      {error && <ErrorState error={error} onRetry={reload} />}
      {loading && !data && <Spinner />}
      {data && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Unidades en alcance" value={data.units ?? 'Todas'} />
            <StatCard label="Pendientes de revisión" value={data.inventoriesByStatus.PENDIENTE_REVISION ?? 0} />
            <StatCard label="Inventarios aprobados" value={data.inventoriesByStatus.APROBADO ?? 0} />
            <StatCard label="Avance promedio" value={`${Math.round(data.averageProgress)}%`} hint="Borradores en edición" />
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <Card title="Versiones por estado">
              <BarList rows={Object.entries(data.inventoriesByStatus).map(([k, v]) => ({ label: VERSION_STATUS[k as VersionStatus]?.label ?? k, value: v ?? 0 }))} />
            </Card>
            <Card title="Equipos registrados por contexto">
              <BarList rows={Object.entries(data.equipmentByContext).map(([k, v]) => ({ label: CONTEXT_LABEL[k] ?? k, value: v }))} />
            </Card>
          </div>
          <Card title="Accesos rápidos">
            <div className="flex flex-wrap gap-3 text-sm">
              {can('INVENTORY:view') && <QuickLink href="/inventarios">Registrar inventario</QuickLink>}
              {can('REVIEW:view') && <QuickLink href="/revision">Revisar pendientes</QuickLink>}
              {can('BULK_IMPORT:view') && <QuickLink href="/carga-masiva">Carga masiva</QuickLink>}
              {can('REPORT:view') && <QuickLink href="/consultas">Consultas y reportes</QuickLink>}
            </div>
          </Card>
        </div>
      )}
    </>
  );
}

function QuickLink({ href, children }: { href: string; children: string }) {
  return (
    <Link href={href} className="rounded-md border border-brand-200 bg-brand-50 px-4 py-2 font-medium text-brand-700 hover:bg-brand-100">
      {children}
    </Link>
  );
}
