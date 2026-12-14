import type { Metadata } from 'next';

import { RequirePermission } from '@/modules/auth';
import { UnitInventoryScreen } from '@/modules/inventories';

/** Área autenticada en cliente (JWT del api-gateway): la navegación puede esperar a la sesión. */
export const instant = false;

export const metadata: Metadata = { title: 'Inventario de la unidad' };

export default function Page() {
  return (
    <RequirePermission permission="INVENTORY:view">
      <UnitInventoryScreen />
    </RequirePermission>
  );
}
