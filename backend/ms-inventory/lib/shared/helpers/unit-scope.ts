import { ErrorMessage } from '../errors/error-message';
import { RpcForbiddenException } from '../errors/rpc-base.exception';
import { AuthUser } from '../interfaces/auth-user.interface';
import { PermissionKey } from '../constants/permissions';
import { ProfileCode } from '../constants/profiles.enum';

/** RN / Autorización: toda operación se restringe a unidades asignadas (denegar por defecto). */
export function assertUnitAccess(user: AuthUser | undefined, unitId: string): void {
    if (!user) throw new RpcForbiddenException();
    if (user.profile === ProfileCode.ADMIN) return;
    if (!user.unitIds?.includes(unitId)) throw new RpcForbiddenException(ErrorMessage.UNIT_NOT_ASSIGNED);
}

export function hasPermission(user: AuthUser | undefined, permission: PermissionKey): boolean {
    return !!user?.permissions?.includes(permission);
}

/** Unidades visibles para el usuario (null = sin restricción: administrador). */
export function scopedUnitIds(user: AuthUser | undefined): string[] | null {
    if (!user) return [];
    if (user.profile === ProfileCode.ADMIN) return null;
    return user.unitIds ?? [];
}
