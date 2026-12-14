import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import { IS_PUBLIC_KEY } from 'lib/shared';

import { IdentityService } from '../services/identity.service';

/** Exige un access token de Keycloak válido en cada operación (denegar por defecto). */
@Injectable()
export class KeycloakAuthGuard implements CanActivate {
    constructor(
        private readonly reflector: Reflector,
        private readonly identity: IdentityService,
    ) {}

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [context.getHandler(), context.getClass()]);
        if (isPublic) return true;

        const request = context.switchToHttp().getRequest();
        const [type, token] = (request.headers?.authorization ?? '').split(' ');
        if (type !== 'Bearer' || !token) throw new UnauthorizedException('Sesión no válida o expirada');
        request.user = await this.identity.authenticate(token);
        return true;
    }
}
