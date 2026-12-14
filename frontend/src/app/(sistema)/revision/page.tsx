import type { Metadata } from 'next';

import { RequirePermission } from '@/modules/auth';
import { PendingReviewsScreen } from '@/modules/reviews';

/** Área autenticada en cliente (JWT del api-gateway): la navegación puede esperar a la sesión. */
export const instant = false;

export const metadata: Metadata = { title: 'Revisión y aprobación' };

export default function Page() {
  return (
    <RequirePermission permission="REVIEW:view">
      <PendingReviewsScreen />
    </RequirePermission>
  );
}
