'use client';

import { unitsService, type ContextConfigRow } from '@/modules/organizational-units';
import { Alert, Card, ErrorState, PageHeader, Spinner } from '@/shared/components/ui';
import { CONTEXT_LABEL, UNIT_TYPE_LABEL } from '@/shared/domain/labels';
import { useApi } from '@/shared/hooks/use-api';
import { useMutation } from '@/shared/hooks/use-mutation';

import { AdminTabs } from './admin-tabs';

/** ADM-05: contextos habilitados por tipo de unidad (definen qué se captura y qué cuenta para el avance). */
export function ContextsConfigScreen() {
  const { data, error, reload, setData } = useApi<ContextConfigRow[]>('/admin/contexts-config');
  const toggle = useMutation(async (unitType: string, context: string, enabled: boolean) => {
    await unitsService.setContextConfig(unitType, context, enabled);
    setData((rows) => rows?.map((r) => (r.unitType === unitType ? { ...r, contexts: r.contexts.map((c) => (c.context === context ? { ...c, enabled } : c)) } : r)));
  });

  if (error) return <ErrorState error={error} onRetry={reload} />;
  const contexts = data?.[0]?.contexts.map((c) => c.context) ?? [];
  return (
    <>
      <PageHeader title="Administración" code="ADM-05" />
      <AdminTabs />
      {toggle.error && <Alert tone="error" className="mb-3">{toggle.error}</Alert>}
      {!data ? (
        <Spinner />
      ) : (
        <Card title="Contextos habilitados por tipo de unidad">
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase text-slate-500">
                  <th className="py-2 pr-4">Tipo de unidad</th>
                  {contexts.map((c) => (
                    <th key={c} className="px-2 py-2 text-center font-medium normal-case">
                      {CONTEXT_LABEL[c] ?? c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.map((row) => (
                  <tr key={row.unitType}>
                    <td className="py-2 pr-4 font-medium text-slate-700">{UNIT_TYPE_LABEL[row.unitType]}</td>
                    {row.contexts.map((c) => (
                      <td key={c.context} className="px-2 py-2 text-center">
                        <input
                          type="checkbox"
                          aria-label={`${UNIT_TYPE_LABEL[row.unitType]} – ${CONTEXT_LABEL[c.context]}`}
                          checked={c.enabled}
                          disabled={toggle.pending}
                          onChange={(e) => toggle.run(row.unitType, c.context, e.target.checked)}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </>
  );
}
