'use client';

import { useState } from 'react';

import { Badge, Button, DataTable, ErrorState, Input, PageHeader, Pagination, Spinner } from '@/shared/components/ui';
import { useApi } from '@/shared/hooks/use-api';
import { useDebounced } from '@/shared/hooks/use-debounced';
import { formatDateTime } from '@/shared/lib/format';
import type { Paginated } from '@/shared/types/api';

import type { Profile, UserRow } from '../types/admin.types';
import { AdminTabs } from './admin-tabs';
import { UserFormModal } from './user-form-modal';
import { UserUnitsModal } from './user-units-modal';

/** ADM-01 / ADM-03: gestión de usuarios y asignación de unidades. */
export function UsersScreen() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<UserRow | 'new' | null>(null);
  const [assigning, setAssigning] = useState<UserRow | null>(null);
  const term = useDebounced(search);
  const { data, error, loading, reload } = useApi<Paginated<UserRow>>('/admin/users', { search: term, page });
  const profiles = useApi<Profile[]>('/admin/profiles');

  return (
    <>
      <PageHeader title="Administración" code="ADM-01" actions={<Button onClick={() => setEditing('new')}>Nuevo usuario</Button>} />
      <AdminTabs />
      <Input className="mb-4 max-w-sm" placeholder="Buscar por usuario, nombre o correo…" value={search} onChange={(e) => (setSearch(e.target.value), setPage(1))} />
      {error && <ErrorState error={error} onRetry={reload} />}
      {loading && !data ? (
        <Spinner />
      ) : (
        data && (
          <>
            <DataTable<UserRow>
              rows={data.items}
              rowKey={(u) => u.id}
              columns={[
                { key: 'username', header: 'Usuario', render: (u) => <span className="font-medium">{u.username}</span> },
                { key: 'name', header: 'Nombre', className: 'min-w-40', render: (u) => u.fullName },
                { key: 'email', header: 'Correo', render: (u) => u.email },
                { key: 'profile', header: 'Perfil', render: (u) => u.profile.name },
                { key: 'active', header: 'Estado', render: (u) => <Badge tone={u.active ? 'green' : 'slate'}>{u.active ? 'Activo' : 'Inactivo'}</Badge> },
                { key: 'idp', header: 'Keycloak', render: (u) => <Badge tone={u.identityLinked ? 'green' : 'amber'}>{u.identityLinked ? 'Vinculada' : 'Sin cuenta'}</Badge> },
                { key: 'last', header: 'Último ingreso', className: 'whitespace-nowrap', render: (u) => formatDateTime(u.lastLoginAt) },
                {
                  key: 'actions',
                  header: '',
                  className: 'text-right whitespace-nowrap',
                  render: (u) => (
                    <>
                      <Button size="sm" variant="ghost" onClick={() => setAssigning(u)}>
                        Unidades
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setEditing(u)}>
                        Editar
                      </Button>
                    </>
                  ),
                },
              ]}
            />
            <Pagination page={data.page} totalPages={data.totalPages} totalCount={data.totalCount} onChange={setPage} />
          </>
        )
      )}
      {editing && (
        <UserFormModal
          user={editing === 'new' ? null : editing}
          profiles={profiles.data ?? []}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            reload();
          }}
        />
      )}
      {assigning && <UserUnitsModal user={assigning} onClose={() => setAssigning(null)} />}
    </>
  );
}
