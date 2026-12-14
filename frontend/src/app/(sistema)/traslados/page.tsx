import type { Metadata } from 'next';

import { RequirePermission } from '@/modules/auth';
import { TransfersScreen } from '@/modules/transfers';

/** Área autenticada en cliente (JWT del api-gateway): la navegación puede esperar a la sesión. */
export const instant = false;

export const metadata: Metadata = { title: 'Traslados' };

export default function Page() {
  return (
    <RequirePermission permission="TRANSFER:view">
      <TransfersScreen />
    </RequirePermission>
  );
}
