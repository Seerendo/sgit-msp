import type { Metadata } from 'next';

import { RequirePermission } from '@/modules/auth';
import { UnitsScreen } from '@/modules/organizational-units';

/** Área autenticada en cliente (JWT del api-gateway): la navegación puede esperar a la sesión. */
export const instant = false;

export const metadata: Metadata = { title: 'Unidades organizacionales' };

export default function Page() {
  return (
    <RequirePermission permission="ORG_UNITS:view">
      <UnitsScreen />
    </RequirePermission>
  );
}
