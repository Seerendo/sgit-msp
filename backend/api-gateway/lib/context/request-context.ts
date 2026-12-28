import { createParamDecorator } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import type { AuthUser } from '../shared/interfaces/auth-user.interface';

/** Contexto que viaja en cada mensaje TCP: id de la solicitud (logs) y usuario autenticado (autorización). */
export interface RequestContext {
    requestId: string;
    user?: AuthUser;
}

// Contexto de la solicitud HTTP en curso: el usuario lo fija KeycloakAuthGuard
export const Ctx = createParamDecorator((_data: unknown, context: ExecutionContext): RequestContext => {
    const request = context.switchToHttp().getRequest<FastifyRequest & { user?: AuthUser }>();
    return { requestId: request.id, user: request.user };
});
