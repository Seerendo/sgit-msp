import type { Metadata } from 'next';

import { RequirePermission } from '@/modules/auth';
import { BulkImportScreen } from '@/modules/bulk-import';

/** Área autenticada en cliente (JWT del api-gateway): la navegación puede esperar a la sesión. */
export const instant = false;

export const metadata: Metadata = { title: 'Carga masiva' };

export default function Page() {
  return (
    <RequirePermission permission="BULK_IMPORT:view">
      <BulkImportScreen />
    </RequirePermission>
  );
}
