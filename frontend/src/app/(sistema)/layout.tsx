import { Suspense } from 'react';

import { ProtectedLayout } from '@/modules/auth';
import { Spinner } from '@/shared/components/ui';

/** Rutas internas: requieren sesión y muestran el menú institucional. */
export default function SistemaLayout({ children }: LayoutProps<'/'>) {
  return (
    <Suspense fallback={<Spinner label="Cargando…" />}>
      <ProtectedLayout>{children}</ProtectedLayout>
    </Suspense>
  );
}
