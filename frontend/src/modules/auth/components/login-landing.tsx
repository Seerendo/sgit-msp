'use client';

import { useRouter } from 'next/navigation';

import { Button } from '@/shared/components/ui';

import { AuthCard } from './auth-card';

/**
 * SEG-01: el inicio de sesión, el bloqueo por intentos fallidos, la recuperación (SEG-02) y el cambio
 * de contraseña (SEG-03) los resuelve Keycloak con la política institucional del realm.
 */
export function LoginLanding() {
  const router = useRouter();
  // El área protegida inicializa Keycloak y redirige a su página de ingreso si no hay sesión.
  return (
    <AuthCard title="Iniciar sesión" code="SEG-01">
      <p className="mb-6 text-center text-sm text-slate-600">Ingrese con su cuenta institucional. Será dirigido al servicio de autenticación del sistema.</p>
      <Button className="w-full" onClick={() => router.push('/inicio')}>
        Ingresar
      </Button>
      <p className="mt-4 text-center text-xs text-slate-500">¿Olvidó su contraseña? Use la opción de recuperación en la pantalla de ingreso.</p>
    </AuthCard>
  );
}
