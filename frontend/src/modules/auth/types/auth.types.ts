import type { Permission, ProfileCode } from '@/shared/domain/permissions';

export interface SessionUser {
  sub: string;
  username: string;
  fullName: string;
  email?: string;
  profile: ProfileCode;
  permissions: Permission[];
  /** Unidades asignadas (vacío para ADMIN = alcance total). */
  unitIds: string[];
}

export const PROFILE_LABEL: Record<ProfileCode, string> = {
  ADMIN: 'Administrador',
  SUPERVISOR: 'Supervisor',
  REGISTRADOR: 'Registrador',
  CONSULTA: 'Consulta',
};
