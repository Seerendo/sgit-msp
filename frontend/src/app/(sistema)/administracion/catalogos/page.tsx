import type { Metadata } from 'next';

import { RequirePermission } from '@/modules/auth';
import { CatalogsScreen } from '@/modules/administration';

/** Área autenticada en cliente (JWT del api-gateway): la navegación puede esperar a la sesión. */
export const instant = false;

export const metadata: Metadata = { title: 'Catálogos' };

export default function Page() {
  return (
    <RequirePermission permission="ADMIN:view">
      <CatalogsScreen />
    </RequirePermission>
  );
}
