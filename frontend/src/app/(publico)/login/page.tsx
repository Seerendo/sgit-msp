import type { Metadata } from 'next';

import { LoginLanding } from '@/modules/auth';

export const metadata: Metadata = { title: 'Iniciar sesión' };

export default function Page() {
  return <LoginLanding />;
}
