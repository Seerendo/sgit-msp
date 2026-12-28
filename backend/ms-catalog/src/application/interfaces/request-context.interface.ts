import type { AuthUser } from 'lib/dto/auth-user.interface';

/** Datos de la solicitud que acompañan a cada caso de uso: correlación de logs y usuario que la ejecuta. */
export interface RequestContext {
    requestId: string;
    user?: AuthUser;
}
