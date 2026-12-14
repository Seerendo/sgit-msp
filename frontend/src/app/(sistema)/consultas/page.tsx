import type { Metadata } from 'next';

import { RequirePermission } from '@/modules/auth';
import { ReportsScreen } from '@/modules/reports';

/** Área autenticada en cliente (JWT del api-gateway): la navegación puede esperar a la sesión. */
export const instant = false;

export const metadata: Metadata = { title: 'Consultas y reportes' };

export default function Page() {
  return (
    <RequirePermission permission="REPORT:view">
      <ReportsScreen />
    </RequirePermission>
  );
}
