import type { Metadata } from 'next';

import { RequirePermission } from '@/modules/auth';
import { InventoriesHome } from '@/modules/inventories';

/** Área autenticada en cliente (JWT del api-gateway): la navegación puede esperar a la sesión. */
export const instant = false;

export const metadata: Metadata = { title: 'Inventarios' };

export default function Page() {
  return (
    <RequirePermission permission="INVENTORY:view">
      <InventoriesHome />
    </RequirePermission>
  );
}
