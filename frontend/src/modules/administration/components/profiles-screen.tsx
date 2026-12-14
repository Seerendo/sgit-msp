'use client';

import { useState } from 'react';

import { Alert, Button, Card, ErrorState, PageHeader, Select, Spinner } from '@/shared/components/ui';
import { PERMISSION_ACTION_LABEL, PERMISSION_MODULE_LABEL } from '@/shared/domain/labels';
import { useApi } from '@/shared/hooks/use-api';
import { useMutation } from '@/shared/hooks/use-mutation';

import { adminService } from '../services/admin.service';
import type { Profile } from '../types/admin.types';
import { AdminTabs } from './admin-tabs';

/** ADM-02: matriz de permisos por perfil (módulo × acción). */
export function ProfilesScreen() {
  const profiles = useApi<Profile[]>('/admin/profiles');
  const catalog = useApi<Record<string, string[]>>('/admin/permissions');
  const [chosen, setChosen] = useState('');
  const profile = profiles.data?.find((p) => p.id === chosen) ?? profiles.data?.[0];

  if (profiles.error) return <ErrorState error={profiles.error} onRetry={profiles.reload} />;
  return (
    <>
      <PageHeader title="Administración" code="ADM-02" />
      <AdminTabs />
      {!profiles.data || !catalog.data || !profile ? (
        <Spinner />
      ) : (
        <PermissionMatrix
          key={`${profile.id}:${profile.permissions.join(',')}`}
          profile={profile}
          profiles={profiles.data}
          catalog={catalog.data}
          onSelect={setChosen}
          onSaved={profiles.reload}
        />
      )}
    </>
  );
}

function PermissionMatrix({
  profile,
  profiles,
  catalog,
  onSelect,
  onSaved,
}: {
  profile: Profile;
  profiles: Profile[];
  catalog: Record<string, string[]>;
  onSelect: (id: string) => void;
  onSaved: () => void;
}) {
  const [selected, setSelected] = useState<Set<string>>(() => new Set(profile.permissions));
  const [saved, setSaved] = useState(false);
  const save = useMutation(async () => {
    await adminService.setProfilePermissions(profile.id, [...selected]);
    setSaved(true);
    onSaved();
  });

  const toggle = (p: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(p)) next.delete(p);
      else next.add(p);
      return next;
    });

  return (
    <Card
      title={
        <Select value={profile.id} onChange={(e) => onSelect(e.target.value)} className="w-64">
          {profiles.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </Select>
      }
      actions={
        <Button onClick={() => save.run()} loading={save.pending}>
          Guardar permisos
        </Button>
      }
    >
      {profile.code === 'ADMIN' && <Alert tone="warning" className="mb-3">Modificar el perfil Administrador puede bloquear el acceso a la administración.</Alert>}
      {save.error && <Alert tone="error" className="mb-3">{save.error}</Alert>}
      {saved && <Alert tone="success" className="mb-3">Permisos actualizados. Aplican a partir del próximo inicio de sesión.</Alert>}
      <div className="overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="text-left text-xs uppercase text-slate-500">
              <th className="py-2 pr-4">Módulo</th>
              <th className="py-2">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {Object.entries(catalog).map(([module, actions]) => (
              <tr key={module}>
                <td className="py-2 pr-4 font-medium text-slate-700">{PERMISSION_MODULE_LABEL[module] ?? module}</td>
                <td className="py-2">
                  <div className="flex flex-wrap gap-3">
                    {actions.map((a) => {
                      const p = `${module}:${a}`;
                      return (
                        <label key={p} className="flex items-center gap-1.5">
                          <input type="checkbox" checked={selected.has(p)} onChange={() => toggle(p)} />
                          {PERMISSION_ACTION_LABEL[a] ?? a}
                        </label>
                      );
                    })}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
