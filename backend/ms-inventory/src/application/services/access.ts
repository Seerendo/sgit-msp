import type { AuthUser } from 'lib/dto/auth-user.interface';
import { ErrorMessage } from 'lib/errors/error-message.enum';
import { rpcError } from 'lib/errors/rpc-error.helper';
import { canAccessUnit, scopedUnitIds } from '../../domain/services/unit-access';
import type { RequestContext } from '../interfaces/request-context.interface';

// Usuario que ejecuta la solicitud: sin él, se deniega
export function actorOf(context: RequestContext, location: string, fn: string): AuthUser {
    if (!context.user) throw rpcError(ErrorMessage.FORBIDDEN, location, fn);
    return context.user;
}

// Toda operación se restringe a las unidades asignadas al usuario (denegar por defecto)
export function assertUnitAccess(context: RequestContext, unitId: string, location: string, fn: string): AuthUser {
    const actor = actorOf(context, location, fn);
    if (!canAccessUnit(actor.profile, actor.unitIds, unitId)) throw rpcError(ErrorMessage.UNIT_NOT_ASSIGNED, location, fn);
    return actor;
}

export const hasPermission = (context: RequestContext, permission: string): boolean => !!context.user?.permissions.includes(permission);

// Unidades visibles; null = sin restricción
export const unitScopeOf = (context: RequestContext): string[] | null => scopedUnitIds(context.user?.profile, context.user?.unitIds);
