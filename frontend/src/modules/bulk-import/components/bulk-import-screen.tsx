'use client';

import { useState } from 'react';

import { useSession } from '@/modules/auth';
import { inventoriesService, useContextDefinitions } from '@/modules/inventories';
import { UnitPicker } from '@/modules/organizational-units';
import { Alert, Badge, Button, Card, DataTable, Field, PageHeader, Select, StatCard } from '@/shared/components/ui';
import { useMutation } from '@/shared/hooks/use-mutation';
import { downloadBase64, readFileAsBase64 } from '@/shared/lib/files';

import { bulkImportService } from '../services/bulk-import.service';
import type { ImportBatch } from '../types/import.types';

const MAX_SIZE = 10 * 1024 * 1024;

/**
 * IMP-01 / IMP-02: plantilla oficial → validación completa del archivo → confirmación.
 * Solo se importan altas de equipos individuales; un archivo con errores no se importa parcialmente.
 */
export function BulkImportScreen() {
  const { can } = useSession();
  const { definitions } = useContextDefinitions();
  const [unitId, setUnitId] = useState('');
  const [context, setContext] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [batch, setBatch] = useState<ImportBatch | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const importable = (definitions ?? []).filter((d) => d.fields.some((f) => f.key === 'code'));

  const template = useMutation(async () => downloadBase64(await bulkImportService.template(context)));
  const validate = useMutation(async () => {
    if (!file) throw new Error('Seleccione el archivo Excel.');
    if (file.size > MAX_SIZE) throw new Error('El archivo supera el tamaño máximo de 10 MB.');
    if (!/\.xlsx$/i.test(file.name)) throw new Error('Solo se aceptan archivos .xlsx generados con la plantilla oficial.');
    setResult(null);
    setBatch(await bulkImportService.validate({ unitId, context, fileName: file.name, contentBase64: await readFileAsBase64(file) }));
  });
  const confirm = useMutation(async () => {
    const summary = await inventoriesService.summary(unitId);
    if (!summary.draft) throw new Error('La unidad no tiene un borrador abierto. Ábralo desde la ficha de inventario.');
    const r = await bulkImportService.confirm(batch!.id, summary.draft.rowVersion);
    setResult(`Se importaron ${r.imported} equipo(s) al borrador de la unidad.`);
    setBatch({ ...batch!, status: 'IMPORTADO' });
  });

  return (
    <>
      <PageHeader title="Carga masiva" code="IMP-01" description="Alta de equipos individuales desde la plantilla Excel oficial. La importación no actualiza registros existentes." />
      <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
        <Card title="1. Unidad, contexto y archivo">
          <div className="space-y-4">
            <Field label="Unidad" required>
              <UnitPicker value={unitId} onChange={(id) => (setUnitId(id), setBatch(null))} />
            </Field>
            <Field label="Contexto" required>
              <Select value={context} placeholder="Seleccione…" onChange={(e) => (setContext(e.target.value), setBatch(null))}>
                {importable.map((d) => (
                  <option key={d.context} value={d.context}>
                    {d.title}
                  </option>
                ))}
              </Select>
            </Field>
            <Button variant="secondary" disabled={!context} loading={template.pending} onClick={() => template.run()} className="w-full">
              Descargar plantilla oficial
            </Button>
            <Field label="Archivo Excel (.xlsx)" required hint="Máximo 10 MB.">
              <input
                type="file"
                accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                onChange={(e) => (setFile(e.target.files?.[0] ?? null), setBatch(null))}
                className="block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:text-brand-700"
              />
            </Field>
            <Button className="w-full" disabled={!unitId || !context || !file || !can('BULK_IMPORT:create')} loading={validate.pending} onClick={() => validate.run()}>
              Validar archivo
            </Button>
            {(template.error || validate.error) && <Alert tone="error">{template.error ?? validate.error}</Alert>}
          </div>
        </Card>

        <div className="space-y-4">
          {!batch && <Alert tone="info">El resultado de la validación (IMP-02) aparecerá aquí. Se revisan todas las filas antes de permitir la importación.</Alert>}
          {batch && (
            <>
              <div className="grid gap-4 sm:grid-cols-4">
                <StatCard label="Filas" value={batch.totalRows} />
                <StatCard label="Válidas" value={batch.validRows} />
                <StatCard label="Con errores" value={batch.errorRows} />
                <StatCard label="Duplicados" value={batch.duplicates} />
              </div>
              <Card
                title={
                  <span className="flex items-center gap-2">
                    2. Resultado de validación <span className="font-mono text-[11px] text-slate-400">IMP-02</span>
                    <Badge tone={batch.status === 'CON_ERRORES' ? 'red' : 'green'}>{batch.status === 'CON_ERRORES' ? 'Con errores' : batch.status === 'IMPORTADO' ? 'Importado' : 'Validado'}</Badge>
                  </span>
                }
                actions={
                  batch.status === 'VALIDADO' && (
                    <Button onClick={() => confirm.run()} loading={confirm.pending}>
                      Confirmar importación
                    </Button>
                  )
                }
              >
                {confirm.error && <Alert tone="error" className="mb-3">{confirm.error}</Alert>}
                {result && <Alert tone="success" className="mb-3">{result}</Alert>}
                {batch.errors.length > 0 ? (
                  <>
                    <p className="mb-3 text-sm text-slate-600">Corrija el archivo y vuelva a validarlo. No se importará ninguna fila mientras existan errores.</p>
                    <DataTable
                      rows={batch.errors.map((e, i) => ({ ...e, key: `${i}` }))}
                      rowKey={(e) => e.key}
                      columns={[
                        { key: 'row', header: 'Fila', render: (e) => e.row },
                        { key: 'field', header: 'Campo', render: (e) => e.field ?? '—' },
                        { key: 'cause', header: 'Causa', render: (e) => e.cause },
                      ]}
                    />
                  </>
                ) : (
                  batch.status === 'VALIDADO' && <p className="text-sm text-slate-600">El archivo es válido. Confirme para registrar {batch.validRows} equipo(s) en el borrador de la unidad.</p>
                )}
              </Card>
            </>
          )}
        </div>
      </div>
    </>
  );
}
