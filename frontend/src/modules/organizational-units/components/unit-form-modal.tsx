'use client';

import { useState, type FormEvent } from 'react';

import { Alert, Button, Field, Input, Modal, Select } from '@/shared/components/ui';
import { ALLOWED_PARENT, UNIT_TYPE_LABEL, type UnitType } from '@/shared/domain/labels';
import { useMutation } from '@/shared/hooks/use-mutation';

import { unitsService } from '../services/units.service';
import type { OrgUnit, UnitInput } from '../types/unit.types';
import { UnitPicker } from './unit-picker';

/** Alta/edición de unidad validando la jerarquía permitida (no se inventan nombres ni códigos). */
export function UnitFormModal({ unit, onClose, onSaved }: { unit: OrgUnit | null | 'new'; onClose: () => void; onSaved: () => void }) {
  const editing = unit && unit !== 'new' ? unit : null;
  const [form, setForm] = useState<UnitInput>(() =>
    editing
      ? { type: editing.type, officialCode: editing.officialCode, name: editing.name, parentId: editing.parentId ?? undefined, active: editing.active }
      : { type: 'ESTABLECIMIENTO_SALUD', officialCode: '', name: '', active: true },
  );
  const save = useMutation((input: UnitInput) => (editing ? unitsService.update(editing.id, input) : unitsService.create(input)));
  const parentTypes = ALLOWED_PARENT[form.type];

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const officialCode = form.officialCode.trim();
    const name = form.name.trim();
    // La edición no cambia tipo ni unidad superior (UpdateUnitDto los excluye).
    const body: UnitInput = editing ? ({ officialCode, name, active: form.active } as UnitInput) : { ...form, officialCode, name };
    if (await save.run(body)) onSaved();
  }

  return (
    <Modal open={!!unit} title={editing ? 'Editar unidad' : 'Nueva unidad organizacional'} onClose={onClose}>
      <form onSubmit={onSubmit} className="space-y-4">
        {save.error && <Alert tone="error">{save.error}</Alert>}
        <Field label="Tipo de unidad" required>
          <Select value={form.type} disabled={!!editing} onChange={(e) => setForm({ ...form, type: e.target.value as UnitType, parentId: undefined })}>
            {(Object.keys(UNIT_TYPE_LABEL) as UnitType[])
              .filter((t) => t !== 'MSP')
              .map((t) => (
                <option key={t} value={t}>
                  {UNIT_TYPE_LABEL[t]}
                </option>
              ))}
          </Select>
        </Field>
        <Field label="Código oficial (unicódigo)" required hint="Debe corresponder al catálogo oficial institucional.">
          <Input value={form.officialCode} onChange={(e) => setForm({ ...form, officialCode: e.target.value })} maxLength={30} required />
        </Field>
        <Field label="Nombre oficial" required>
          <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={250} required />
        </Field>
        {parentTypes.length > 0 && !editing && (
          <Field label={`Unidad superior (${parentTypes.map((t) => UNIT_TYPE_LABEL[t]).join(' / ')})`} required>
            <UnitPicker scope="all" value={form.parentId ?? ''} types={parentTypes} onChange={(id) => setForm({ ...form, parentId: id || undefined })} />
          </Field>
        )}
        {editing && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.active ?? true} onChange={(e) => setForm({ ...form, active: e.target.checked })} /> Unidad activa
          </label>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" loading={save.pending}>
            Guardar
          </Button>
        </div>
      </form>
    </Modal>
  );
}
