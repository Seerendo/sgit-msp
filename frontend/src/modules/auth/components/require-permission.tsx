'use client';

import type { ReactNode } from 'react';

import { Alert } from '@/shared/components/ui';
import type { Permission } from '@/shared/domain/permissions';

import { useSession } from '../context/session-context';

/** Muestra el contenido solo si el usuario tiene el permiso (la API vuelve a validarlo). */
export function RequirePermission({ permission, children }: { permission: Permission; children: ReactNode }) {
  const { can } = useSession();
  if (!can(permission)) return <Alert tone="warning" title="Acceso restringido">Su perfil no tiene permiso para acceder a esta opción.</Alert>;
  return <>{children}</>;
}
