import type { Metadata } from 'next';

import { RequirePermission } from '@/modules/auth';
import { VersionCompare } from '@/modules/audit';

/** Área autenticada en cliente (JWT del api-gateway): la navegación puede esperar a la sesión. */
export const instant = false;

export const metadata: Metadata = { title: 'Comparar versiones' };

export default function Page() {
  return (
    <RequirePermission permission="INVENTORY:view">
      <VersionCompare />
    </RequirePermission>
  );
}
