'use client';

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { Button, Spinner } from '@/shared/components/ui';
import type { Permission } from '@/shared/domain/permissions';
import { setAccessTokenProvider } from '@/shared/lib/access-token';
import { ApiError, errorMessage, UNAUTHORIZED_EVENT } from '@/shared/lib/http';

import { changePassword, freshToken, initKeycloak, keycloakSessionId, logout } from '../lib/keycloak';
import { authService } from '../services/auth.service';
import type { SessionUser } from '../types/auth.types';
import { AuthCard } from '../components/auth-card';

interface SessionValue {
  user: SessionUser;
  can: (permission: Permission) => boolean;
  refresh: () => Promise<void>;
  logout: () => void;
  changePassword: () => void;
}

type State = { status: 'loading' } | { status: 'ready'; user: SessionUser } | { status: 'error'; message: string; canRetry: boolean };

const SessionContext = createContext<SessionValue | null>(null);
const STARTED_KEY = 'sgit:session-started';

let initialLoad: Promise<SessionUser> | null = null;

/** Una sola carga por página aunque React monte el proveedor dos veces (modo estricto). */
function loadUser(): Promise<SessionUser> {
  initialLoad ??= startSession();
  return initialLoad;
}

/** Ingresa por Keycloak, registra el inicio de sesión una vez y carga el usuario SGIT (perfil, permisos, unidades). */
async function startSession(): Promise<SessionUser> {
  await initKeycloak();
  setAccessTokenProvider(freshToken);
  const sid = keycloakSessionId();
  if (sid && sessionStorage.getItem(STARTED_KEY) !== sid) {
    const user = await authService.startSession();
    sessionStorage.setItem(STARTED_KEY, sid);
    return user;
  }
  return authService.me();
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    loadUser().then(
      (user) => !cancelled && setState({ status: 'ready', user }),
      (e) => {
        if (cancelled) return;
        // 403: autenticado en Keycloak pero sin alta (o inactivo) en SGIT.
        const disabled = e instanceof ApiError && e.status === 403;
        setState({ status: 'error', message: errorMessage(e), canRetry: !disabled });
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const onUnauthorized = () => void logout();
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, []);

  const value = useMemo<SessionValue | null>(() => {
    if (state.status !== 'ready') return null;
    const { user } = state;
    return {
      user,
      can: (p) => user.permissions.includes(p),
      refresh: async () => setState({ status: 'ready', user: await authService.me() }),
      logout: () => void logout(),
      changePassword: () => void changePassword(),
    };
  }, [state]);

  if (state.status === 'error') {
    return (
      <AuthCard title="No se pudo iniciar la sesión" code="SEG-01">
        <p className="mb-6 text-center text-sm text-slate-600">{state.message}</p>
        <div className="flex justify-center gap-2">
          {state.canRetry && <Button onClick={() => window.location.reload()}>Reintentar</Button>}
          <Button variant="secondary" onClick={() => void logout()}>
            Salir
          </Button>
        </div>
      </AuthCard>
    );
  }
  if (!value) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner label="Verificando sesión…" />
      </div>
    );
  }
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession debe usarse dentro de <SessionProvider>');
  return ctx;
}
