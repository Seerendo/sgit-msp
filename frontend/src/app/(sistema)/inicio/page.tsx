import type { Metadata } from 'next';

import { RequirePermission } from '@/modules/auth';
import { DashboardScreen } from '@/modules/dashboard';

/** Área autenticada en cliente (JWT del api-gateway): la navegación puede esperar a la sesión. */
export const instant = false;

export const metadata: Metadata = { title: 'Inicio' };

export default function Page() {
  return (
    <RequirePermission permission="DASHBOARD:view">
      <DashboardScreen />
    </RequirePermission>
  );
}
