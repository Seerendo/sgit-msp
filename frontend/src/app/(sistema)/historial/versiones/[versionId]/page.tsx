import type { Metadata } from 'next';

import { RequirePermission } from '@/modules/auth';
import { VersionHistoryDetail } from '@/modules/audit';

/** Área autenticada en cliente (JWT del api-gateway): la navegación puede esperar a la sesión. */
export const instant = false;

export const metadata: Metadata = { title: 'Detalle de versión' };

export default function Page() {
  return (
    <RequirePermission permission="INVENTORY:view">
      <VersionHistoryDetail />
    </RequirePermission>
  );
}
