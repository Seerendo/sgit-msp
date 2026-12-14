'use client';

import { useState, type FormEvent } from 'react';

import { CatalogSelect } from '@/modules/catalogs';
import { inventoriesService } from '@/modules/inventories';
import { UnitPicker } from '@/modules/organizational-units';
import { Alert, Button, Field, Input, Modal, Select, Textarea } from '@/shared/components/ui';
import { useMutation } from '@/shared/hooks/use-mutation';

import { transfersService } from '../services/transfers.service';

/** TRA-01: solicitud de traslado de un equipo individual entre unidades autorizadas (RN-10). */
export function TransferRequestModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [origin, setOrigin] = useState('');
  const [code, setCode] = useState('');
  const [found, setFound] = useState<{ id: string; code: string }[]>([]);
  const [form, setForm] = useState({ equipmentId: '', destinationUnitId: '', transferDate: new Date().toISOString().slice(0, 10), reasonId: '', notes: '' });

  const search = useMutation(async () => setFound(await inventoriesService.searchEquipment(origin, code.trim())));
  const save = useMutation(async () => {
    if (form.destinationUnitId === origin) throw new Error('La unidad destino debe ser diferente de la unidad origen.');
    await transfersService.request({ ...form, notes: form.notes.trim() || undefined });
    onSaved();
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    void save.run();
  }

  return (
    <Modal open title="Solicitar traslado (TRA-01)" onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-4">
        {(save.error || search.error) && <Alert tone="error">{save.error ?? search.error}</Alert>}
        <Field label="Unidad origen" required>
          <UnitPicker value={origin} onChange={(id) => (setOrigin(id), setFound([]), setForm((f) => ({ ...f, equipmentId: '' })))} />
        </Field>
        <div className="grid gap-2 sm:grid-cols-[1fr_auto] sm:items-end">
          <Field label="Código de inventario del equipo">
            <Input value={code} onChange={(e) => setCode(e.target.value)} disabled={!origin} />
          </Field>
          <Button variant="secondary" onClick={() => search.run()} disabled={!origin} loading={search.pending}>
            Buscar
          </Button>
        </div>
        {found.length > 0 && (
          <Field label="Equipo" required>
            <Select value={form.equipmentId} placeholder="Seleccione el equipo" onChange={(e) => setForm({ ...form, equipmentId: e.target.value })}>
              {found.map((eq) => (
                <option key={eq.id} value={eq.id}>
                  {eq.code}
                </option>
              ))}
            </Select>
          </Field>
        )}
        <Field label="Unidad destino" required>
          <UnitPicker value={form.destinationUnitId} onChange={(id) => setForm({ ...form, destinationUnitId: id })} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Fecha del traslado" required>
            <Input type="date" value={form.transferDate} onChange={(e) => setForm({ ...form, transferDate: e.target.value })} required />
          </Field>
          <Field label="Motivo" required>
            <CatalogSelect catalog="TRANSFER_REASON" value={form.reasonId} onChange={(id) => setForm({ ...form, reasonId: id })} />
          </Field>
        </div>
        <Field label="Observaciones">
          <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} maxLength={500} />
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" loading={save.pending} disabled={!form.equipmentId || !form.destinationUnitId || !form.reasonId}>
            Solicitar traslado
          </Button>
        </div>
      </form>
    </Modal>
  );
}
