import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import { AuthUser, PermissionKey, PERMISSIONS_KEY } from 'lib/shared';

/** Verifica permisos explícitos por acción (ADM-02). El alcance por unidad lo aplica cada microservicio. */
@Injectable()
export class PermissionsGuard implements CanActivate {
    constructor(private readonly reflector: Reflector) {}

    canActivate(context: ExecutionContext): boolean {
        const required = this.reflector.getAllAndOverride<PermissionKey[]>(PERMISSIONS_KEY, [context.getHandler(), context.getClass()]);
        if (!required?.length) return true;
        const user = context.switchToHttp().getRequest().user as AuthUser;
        const granted = new Set(user?.permissions ?? []);
        if (!required.every((p) => granted.has(p))) throw new ForbiddenException('No tiene permisos para realizar esta acción');
        return true;
    }
}
