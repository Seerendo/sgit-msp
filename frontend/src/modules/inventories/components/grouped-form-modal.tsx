'use client';

import { useState, type FormEvent } from 'react';

import { Alert, Button, Field, Input, Modal } from '@/shared/components/ui';

import { useCatalogNames } from '../hooks/use-catalog-names';
import type { Attributes, FieldSpec } from '../types/inventory.types';
import { isRequired, validateClient } from '../utils/fields';
import { DynamicField } from './dynamic-field';

const INDIVIDUAL = ['code', 'serialNumber'];

/**
 * INV-09 / RN-09: registro agrupado. Los atributos comunes se ingresan una vez y cada equipo
 * conserva su código de inventario y número de serie individuales.
 */
export function GroupedFormModal({
  fields,
  onClose,
  onSubmit,
}: {
  fields: FieldSpec[];
  onClose: () => void;
  onSubmit: (common: Attributes, items: { code: string; serialNumber?: string }[]) => Promise<string | null>;
}) {
  const [common, setCommon] = useState<Attributes>({});
  const [rows, setRows] = useState([{ code: '', serialNumber: '' }]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const nameOf = useCatalogNames(fields);
  const commonFields = fields.filter((f) => !INDIVIDUAL.includes(f.key));
  const hasSerial = fields.some((f) => f.key === 'serialNumber');

  function onChange(key: string, value: unknown) {
    setCommon((prev) => {
      const next = { ...prev, [key]: value };
      for (const f of fields) if (f.filterBy === key && prev[key] !== value) next[f.key] = null;
      return next;
    });
  }

  function setRow(i: number, patch: Partial<(typeof rows)[number]>) {
    setRows((prev) => prev.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const found = validateClient(commonFields, common, nameOf);
    const codes = rows.map((r) => r.code.trim());
    if (codes.some((c) => !c)) found._rows = 'Cada equipo debe tener su código de inventario.';
    else if (new Set(codes).size !== codes.length) found._rows = 'Hay códigos repetidos en el lote.';
    setErrors(found);
    if (Object.keys(found).length) return;
    setPending(true);
    setServerError(
      await onSubmit(
        common,
        rows.map((r) => ({ code: r.code.trim(), serialNumber: r.serialNumber.trim() || undefined })),
      ),
    );
    setPending(false);
  }

  return (
    <Modal open title="Registro agrupado de equipos (INV-09)" onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-5">
        {serverError && <Alert tone="error">{serverError}</Alert>}
        <section>
          <h3 className="mb-2 text-sm font-semibold text-slate-700">Atributos comunes</h3>
          <div className="grid gap-4 md:grid-cols-2">
            {commonFields.map((f) => (
              <DynamicField key={f.key} field={f} attrs={common} required={isRequired(f, common, nameOf)} error={errors[f.key]} onChange={onChange} />
            ))}
          </div>
        </section>
        <section>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-700">Equipos individuales ({rows.length})</h3>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setRows((r) => [...r, { code: '', serialNumber: '' }])}
              disabled={rows.length >= 200}
            >
              Agregar fila
            </Button>
          </div>
          {errors._rows && (
            <Alert tone="error" className="mb-2">
              {errors._rows}
            </Alert>
          )}
          <div className="space-y-2">
            {rows.map((r, i) => (
              <div key={i} className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
                <Field label={`Código #${i + 1}`} required>
                  <Input value={r.code} onChange={(e) => setRow(i, { code: e.target.value })} maxLength={50} />
                </Field>
                {hasSerial ? (
                  <Field label="Número de serie">
                    <Input value={r.serialNumber} onChange={(e) => setRow(i, { serialNumber: e.target.value })} maxLength={100} />
                  </Field>
                ) : (
                  <span />
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setRows((prev) => prev.filter((_, idx) => idx !== i))}
                  disabled={rows.length === 1}
                  aria-label="Quitar fila"
                >
                  ✕
                </Button>
              </div>
            ))}
          </div>
        </section>
        <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" loading={pending}>
            Registrar {rows.length} equipo(s)
          </Button>
        </div>
      </form>
    </Modal>
  );
}
