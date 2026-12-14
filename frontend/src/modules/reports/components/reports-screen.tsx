'use client';

import { useState } from 'react';

import { useSession } from '@/modules/auth';
import { CatalogSelect } from '@/modules/catalogs';
import { displayValue, useContextDefinitions, type Attributes } from '@/modules/inventories';
import { UnitPicker, type OrgUnit } from '@/modules/organizational-units';
import { Alert, Button, DataTable, ErrorState, Field, Input, PageHeader, Pagination, Select, Spinner } from '@/shared/components/ui';
import { CONTEXT_LABEL } from '@/shared/domain/labels';
import { useApi } from '@/shared/hooks/use-api';
import { useDebounced } from '@/shared/hooks/use-debounced';
import { useMutation } from '@/shared/hooks/use-mutation';
import { downloadBase64 } from '@/shared/lib/files';
import { api } from '@/shared/lib/http';
import type { Base64File, Paginated } from '@/shared/types/api';

interface ReportRow {
  id: string;
  equipmentId: string;
  code: string;
  context: string;
  unit: OrgUnit | null;
  attributes: Attributes;
}
type ReportPage = Paginated<ReportRow> & { catalogLabels?: Record<string, string> };

/** CON-01 / REP-01: consulta filtrada por alcance y exportación Excel de campos autorizados (RN-15). */
export function ReportsScreen() {
  const { can } = useSession();
  const { definitions } = useContextDefinitions();
  const [unitId, setUnitId] = useState('');
  const [territoryUnitId, setTerritoryUnitId] = useState('');
  const [context, setContext] = useState('');
  const [statusId, setStatusId] = useState('');
  const [version, setVersion] = useState<'current' | 'draft' | 'history'>('current');
  const [asOf, setAsOf] = useState(() => new Date().toLocaleDateString('en-CA'));
  const [search, setSearch] = useState('');
  const [sensitive, setSensitive] = useState(false);
  const [page, setPage] = useState(1);
  const term = useDebounced(search);
  const filters = {
    unitIds: unitId ? [unitId] : undefined,
    territoryUnitId: territoryUnitId || undefined,
    context: context || undefined,
    statusId: statusId || undefined,
    version,
    asOf: version === 'history' ? asOf : undefined,
  };
  const { data, error, loading, reload } = useApi<ReportPage>('/reports/search', { ...filters, search: term, page, size: 20 });

  const exportXlsx = useMutation(async () => {
    downloadBase64(await api<Base64File>('/reports/export', { method: 'POST', body: { ...filters, includeSensitive: sensitive || undefined } }));
  });

  const def = definitions?.find((d) => d.context === context);
  const labels = data?.catalogLabels ?? {};
  const statusField = def?.fields.find((f) => f.key === 'statusId');
  const detailFields = (def?.fields ?? []).filter((f) => !['code', 'ownerId'].includes(f.key)).slice(0, 4);
  const reset = () => setPage(1);

  return (
    <>
      <PageHeader
        title="Consultas y reportes"
        code="CON-01"
        description="Por defecto se consulta la versión aprobada vigente de cada unidad; también el borrador o la versión aprobada a una fecha de corte."
        actions={
          can('REPORT:export') && (
            <Button onClick={() => exportXlsx.run()} loading={exportXlsx.pending}>
              Exportar a Excel (REP-01)
            </Button>
          )
        }
      />
      <div className="mb-4 grid gap-3 rounded-lg border border-slate-200 bg-white p-4 md:grid-cols-2 lg:grid-cols-3">
        <Field label="Territorio" hint="Dirección Provincial u Oficina Técnica: incluye sus unidades dependientes." className="lg:col-span-2">
          <UnitPicker
            value={territoryUnitId}
            onChange={(id) => (setTerritoryUnitId(id), reset())}
            types={['DIRECCION_PROVINCIAL', 'OFICINA_TECNICA']}
            scope="all"
            placeholder="Todos los territorios"
          />
        </Field>
        <Field label="Unidad" className="lg:col-span-2">
          <UnitPicker value={unitId} onChange={(id) => (setUnitId(id), reset())} placeholder="Todas las unidades autorizadas" />
        </Field>
        <Field label="Contexto">
          <Select
            value={context}
            placeholder="Todos los contextos con equipos"
            onChange={(e) => (setContext(e.target.value), setStatusId(''), reset())}
          >
            {(definitions ?? [])
              .filter((d) => d.fields.some((f) => f.key === 'code'))
              .map((d) => (
                <option key={d.context} value={d.context}>
                  {d.title}
                </option>
              ))}
          </Select>
        </Field>
        <Field label="Estado del equipo">
          <CatalogSelect
            catalog="EQUIPMENT_STATUS"
            value={statusId}
            onChange={(id) => (setStatusId(id), reset())}
            disabled={!!context && !statusField}
          />
        </Field>
        <Field label="Versión">
          <Select value={version} onChange={(e) => (setVersion(e.target.value as typeof version), reset())}>
            <option value="current">Aprobada vigente</option>
            <option value="draft">Borrador en edición</option>
            <option value="history">Aprobada a una fecha (historial)</option>
          </Select>
        </Field>
        {version === 'history' && (
          <Field label="Fecha de corte" hint="Versión aprobada vigente al cierre de ese día.">
            <Input type="date" value={asOf} max={new Date().toLocaleDateString('en-CA')} onChange={(e) => (setAsOf(e.target.value), reset())} />
          </Field>
        )}
        <Field label="Código de inventario">
          <Input value={search} onChange={(e) => (setSearch(e.target.value), reset())} placeholder="Buscar…" />
        </Field>
        {can('REPORT:sensitive') && (
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={sensitive} onChange={(e) => setSensitive(e.target.checked)} /> Incluir datos sensibles en la exportación
          </label>
        )}
      </div>
      {exportXlsx.error && (
        <Alert tone="error" className="mb-3">
          {exportXlsx.error}
        </Alert>
      )}
      {error && <ErrorState error={error} onRetry={reload} />}
      {loading && !data ? (
        <Spinner />
      ) : (
        data && (
          <>
            <DataTable<ReportRow>
              rows={data.items}
              rowKey={(r) => r.id}
              empty="No se encontraron equipos con los filtros seleccionados."
              columns={[
                { key: 'unit', header: 'Unidad', render: (r) => (r.unit ? `${r.unit.officialCode} — ${r.unit.name}` : '—') },
                { key: 'context', header: 'Contexto', render: (r) => CONTEXT_LABEL[r.context] ?? r.context },
                { key: 'code', header: 'Código', render: (r) => <span className="font-mono text-xs">{r.code}</span> },
                ...(def
                  ? detailFields.map((f) => ({ key: f.key, header: f.label, render: (r: ReportRow) => displayValue(f, r.attributes[f.key], labels) }))
                  : [{ key: 'status', header: 'Estado', render: (r: ReportRow) => labels[String(r.attributes.statusId)] ?? '—' }]),
              ]}
            />
            <Pagination page={data.page} totalPages={data.totalPages} totalCount={data.totalCount} onChange={setPage} />
          </>
        )
      )}
    </>
  );
}
