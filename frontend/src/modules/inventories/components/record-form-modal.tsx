'use client';

import { useState, type FormEvent } from 'react';

import { Alert, Button, Modal } from '@/shared/components/ui';

import { useCatalogNames } from '../hooks/use-catalog-names';
import type { Attributes, FieldSpec } from '../types/inventory.types';
import { isRequired, validateClient } from '../utils/fields';
import { DynamicField } from './dynamic-field';

/** Formulario dinámico de un registro (equipo, agregado LAN o enlace) a partir de los FieldSpec. */
export function RecordFormModal({
  title,
  fields,
  initial,
  onClose,
  onSubmit,
  excludeKeys = [],
}: {
  title: string;
  fields: FieldSpec[];
  initial: Attributes;
  onClose: () => void;
  onSubmit: (attrs: Attributes) => Promise<string | null>;
  excludeKeys?: string[];
}) {
  const [attrs, setAttrs] = useState<Attributes>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const nameOf = useCatalogNames(fields);
  const visible = fields.filter((f) => !excludeKeys.includes(f.key));

  function onChange(key: string, value: unknown) {
    setAttrs((prev) => {
      const next = { ...prev, [key]: value };
      // Catálogo dependiente: al cambiar la marca se limpia el modelo
      for (const f of fields) if (f.filterBy === key && prev[key] !== value) next[f.key] = null;
      return next;
    });
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const found = validateClient(visible, attrs, nameOf);
    setErrors(found);
    if (Object.keys(found).length) return;
    setPending(true);
    setServerError(await onSubmit(attrs));
    setPending(false);
  }

  return (
    <Modal open title={title} onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-4">
        {serverError && <Alert tone="error">{serverError}</Alert>}
        <div className="grid gap-4 md:grid-cols-2">
          {visible.map((f) => (
            <div key={f.key} className={f.type === 'textarea' || f.type === 'catalog-multi' ? 'md:col-span-2' : undefined}>
              <DynamicField field={f} attrs={attrs} required={isRequired(f, attrs, nameOf)} error={errors[f.key]} onChange={onChange} />
            </div>
          ))}
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" loading={pending}>
            Guardar
          </Button>
        </div>
      </form>
    </Modal>
  );
}
