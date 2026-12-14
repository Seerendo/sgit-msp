import { PermissionKey } from '../constants/permissions';
import { ProfileCode } from '../constants/profiles.enum';

/** Usuario autenticado en SGIT: identidad de Keycloak resuelta a perfil, permisos y unidades (ms-security). */
export interface AuthUser {
    /** Id del usuario SGIT (no el de Keycloak). */
    sub: string;
    username: string;
    fullName: string;
    profile: ProfileCode;
    permissions: PermissionKey[];
    /** Unidades organizacionales asignadas explícitamente (ADM-03: sin acceso implícito a toda la provincia). */
    unitIds: string[];
}
