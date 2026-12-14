import type { Metadata } from 'next';

import { RequirePermission } from '@/modules/auth';
import { HistoryScreen } from '@/modules/audit';

/** Área autenticada en cliente (JWT del api-gateway): la navegación puede esperar a la sesión. */
export const instant = false;

export const metadata: Metadata = { title: 'Historial y auditoría' };

export default function Page() {
  return (
    <RequirePermission permission="INVENTORY:view">
      <HistoryScreen />
    </RequirePermission>
  );
}
