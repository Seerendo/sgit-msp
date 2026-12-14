import { api } from '@/shared/lib/http';

import type { SessionUser } from '../types/auth.types';

export const authService = {
  me: () => api<SessionUser>('/auth/me'),
  /** Registra el ingreso (auditoría y último ingreso) la primera vez de cada sesión de Keycloak. */
  startSession: () => api<SessionUser>('/auth/session', { method: 'POST' }),
};

/** Misma política que el realm de Keycloak (para validar la contraseña temporal en Administración). */
export const PASSWORD_POLICY = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{10,}$/;
export const PASSWORD_HINT = 'Mínimo 10 caracteres, con mayúscula, minúscula, número y símbolo; no puede contener el usuario.';
