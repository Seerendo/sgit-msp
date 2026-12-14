'use client';

import { useEffect, useState } from 'react';

import { unitsService, UnitPicker, type OrgUnit } from '@/modules/organizational-units';
import { Alert, Button, Modal, Spinner } from '@/shared/components/ui';
import { UNIT_TYPE_LABEL } from '@/shared/domain/labels';
import { useMutation } from '@/shared/hooks/use-mutation';
import { errorMessage } from '@/shared/lib/http';

import { adminService } from '../services/admin.service';
import type { UserRow } from '../types/admin.types';

type UnitLite = Pick<OrgUnit, 'id' | 'name' | 'officialCode' | 'type'>;

/** ADM-03: asignación explícita de una o varias unidades (define el alcance del usuario). */
export function UserUnitsModal({ user, onClose }: { user: UserRow; onClose: () => void }) {
  const [units, setUnits] = useState<UnitLite[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [picker, setPicker] = useState('');
  const save = useMutation(async () => {
    await adminService.setUserUnits(user.id, (units ?? []).map((u) => u.id));
    onClose();
  });

  useEffect(() => {
    adminService
      .userUnits(user.id)
      .then((ids) => Promise.all(ids.map((id) => unitsService.get(id))))
      .then(setUnits)
      .catch((e) => setError(errorMessage(e)));
  }, [user.id]);

  function add(id: string, unit?: OrgUnit) {
    setPicker('');
    if (!unit || units?.some((u) => u.id === id)) return;
    setUnits((prev) => [...(prev ?? []), unit]);
  }

  return (
    <Modal
      open
      wide
      title={`Unidades asignadas — ${user.fullName}`}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={() => save.run()} loading={save.pending} disabled={!units}>
            Guardar asignación
          </Button>
        </>
      }
    >
      {(error || save.error) && <Alert tone="error" className="mb-3">{error ?? save.error}</Alert>}
      {user.profile.code === 'ADMIN' && <Alert tone="info" className="mb-3">El perfil Administrador tiene alcance sobre todas las unidades.</Alert>}
      <div className="mb-4">
        <UnitPicker value={picker} onChange={add} placeholder="Agregar unidad…" />
      </div>
      {!units ? (
        <Spinner />
      ) : units.length === 0 ? (
        <p className="text-sm text-slate-500">Sin unidades asignadas.</p>
      ) : (
        <ul className="divide-y divide-slate-100 rounded border border-slate-200">
          {units.map((u) => (
            <li key={u.id} className="flex items-center justify-between px-3 py-2 text-sm">
              <span>
                <span className="font-mono text-xs text-slate-500">{u.officialCode}</span> {u.name} <span className="text-xs text-slate-500">({UNIT_TYPE_LABEL[u.type]})</span>
              </span>
              <Button size="sm" variant="ghost" className="text-red-700" onClick={() => setUnits(units.filter((x) => x.id !== u.id))}>
                Quitar
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
