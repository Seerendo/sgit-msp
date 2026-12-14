'use client';

import { useState, type FormEvent } from 'react';

import { Alert, Button, Field, Input, Modal, Select } from '@/shared/components/ui';
import { useMutation } from '@/shared/hooks/use-mutation';
import { PASSWORD_HINT, PASSWORD_POLICY } from '@/modules/auth';

import { adminService } from '../services/admin.service';
import type { Profile, UserInput, UserRow } from '../types/admin.types';

/**
 * ADM-01: alta y edición de usuarios. La cuenta se crea también en Keycloak con contraseña temporal,
 * que Keycloak obliga a cambiar en el primer ingreso.
 */
export function UserFormModal({ user, profiles, onClose, onSaved }: { user: UserRow | null; profiles: Profile[]; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState<UserInput>(
    user ? { username: user.username, fullName: user.fullName, email: user.email, profileId: user.profile.id, active: user.active } : { username: '', fullName: '', email: '', profileId: '', password: '' },
  );
  const save = useMutation(async () => {
    const containsUser = !!form.username && !!form.password?.toLowerCase().includes(form.username.toLowerCase());
    if (form.password && (!PASSWORD_POLICY.test(form.password) || containsUser)) throw new Error(`Contraseña no válida. ${PASSWORD_HINT}`);
    const body = { ...form, password: form.password || undefined };
    if (user) await adminService.updateUser(user.id, body);
    else await adminService.createUser(body);
    onSaved();
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    void save.run();
  }

  return (
    <Modal open title={user ? 'Editar usuario' : 'Nuevo usuario'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        {save.error && <Alert tone="error">{save.error}</Alert>}
        <Field label="Usuario" required>
          <Input value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} maxLength={60} required />
        </Field>
        <Field label="Nombres completos" required>
          <Input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} maxLength={150} required />
        </Field>
        <Field label="Correo institucional" required>
          <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
        </Field>
        <Field label="Perfil" required>
          <Select value={form.profileId} placeholder="Seleccione…" onChange={(e) => setForm({ ...form, profileId: e.target.value })} required>
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={user ? 'Nueva contraseña temporal (opcional)' : 'Contraseña temporal'} required={!user} hint={user && !user.identityLinked ? `Este usuario aún no tiene cuenta en Keycloak: al indicar una contraseña se crea. ${PASSWORD_HINT}` : PASSWORD_HINT}>
          <Input type="password" value={form.password ?? ''} onChange={(e) => setForm({ ...form, password: e.target.value })} autoComplete="new-password" required={!user} />
        </Field>
        {user && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.active ?? true} onChange={(e) => setForm({ ...form, active: e.target.checked })} /> Usuario activo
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
