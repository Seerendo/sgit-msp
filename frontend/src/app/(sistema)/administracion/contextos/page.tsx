import type { Metadata } from 'next';

import { RequirePermission } from '@/modules/auth';
import { ContextsConfigScreen } from '@/modules/administration';

/** Área autenticada en cliente (JWT del api-gateway): la navegación puede esperar a la sesión. */
export const instant = false;

export const metadata: Metadata = { title: 'Contextos por tipo de unidad' };

export default function Page() {
  return (
    <RequirePermission permission="ADMIN:view">
      <ContextsConfigScreen />
    </RequirePermission>
  );
}
