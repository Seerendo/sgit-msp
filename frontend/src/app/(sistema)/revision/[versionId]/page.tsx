import type { Metadata } from 'next';

import { RequirePermission } from '@/modules/auth';
import { ReviewDetailScreen } from '@/modules/reviews';

/** Área autenticada en cliente (JWT del api-gateway): la navegación puede esperar a la sesión. */
export const instant = false;

export const metadata: Metadata = { title: 'Revisión de inventario' };

export default function Page() {
  return (
    <RequirePermission permission="REVIEW:view">
      <ReviewDetailScreen />
    </RequirePermission>
  );
}
