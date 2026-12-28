import { Inject, Injectable, Logger } from '@nestjs/common';
import { AUDIT_LOG } from '../../domain/interfaces/audit-log.interface';
import type { AuditLog } from '../../domain/interfaces/audit-log.interface';
import type { IdentityClaims } from '../../domain/interfaces/identity-claims.interface';
import type { User } from '../../domain/interfaces/user.interface';
import { USER_REPOSITORY } from '../../domain/interfaces/user.repository.interface';
import type { UserRepository } from '../../domain/interfaces/user.repository.interface';
import type { AuthUser } from 'lib/dto/auth-user.interface';
import { ErrorMessage } from 'lib/errors/error-message.enum';
import { rpcError, toRpcException } from 'lib/errors/rpc-error.helper';
import type { CurrentUserView } from '../interfaces/user-view.interface';
import type { RequestContext } from '../interfaces/request-context.interface';
import { toAuthUser } from '../mappers/user-view.mapper';

const LOCATION = 'AuthService';

/**
 * La autenticación (SEG-01/02/03, bloqueo por intentos, política de contraseña) la resuelve Keycloak. Aquí se
 * traduce su identidad al usuario SGIT con su perfil, permisos y unidades. Denegar por defecto.
 */
@Injectable()
export class AuthService {
    readonly #logger = new Logger(AuthService.name);

    constructor(
        @Inject(USER_REPOSITORY) private readonly userRepository: UserRepository,
        @Inject(AUDIT_LOG) private readonly auditLog: AuditLog,
    ) {}

    // El gateway la consulta por cada token válido (con caché corta)
    async resolveIdentity(claims: IdentityClaims, requestId: string): Promise<AuthUser> {
        try {
            const user = (await this.userRepository.findByKeycloakId(claims.sub)) ?? (await this.linkOnFirstLogin(claims, requestId));
            if (!user?.active) throw rpcError(ErrorMessage.ACCOUNT_NOT_ENABLED, LOCATION, 'resolveIdentity');
            return toAuthUser(user);
        } catch (error) {
            throw toRpcException(error, LOCATION, 'resolveIdentity');
        }
    }

    // Inicio de sesión en SGIT tras volver de Keycloak: registra el ingreso y lo audita
    async startSession(context: RequestContext): Promise<CurrentUserView> {
        try {
            const actor = this.requireUser(context, 'startSession');
            await this.userRepository.touchLastLogin(actor.sub);
            void this.auditLog.record(context.requestId, {
                action: 'LOGIN',
                entity: 'user',
                entityId: actor.sub,
                actorId: actor.sub,
                actorUsername: actor.username,
            });
            return await this.current(actor.sub);
        } catch (error) {
            throw toRpcException(error, LOCATION, 'startSession');
        }
    }

    async me(context: RequestContext): Promise<CurrentUserView> {
        try {
            return await this.current(this.requireUser(context, 'me').sub);
        } catch (error) {
            throw toRpcException(error, LOCATION, 'me');
        }
    }

    private async current(userId: string): Promise<CurrentUserView> {
        const user = await this.userRepository.findById(userId);
        if (!user?.active) throw rpcError(ErrorMessage.ACCOUNT_NOT_ENABLED, LOCATION, 'current');
        return { ...toAuthUser(user), email: user.email };
    }

    // Vincula un usuario SGIT existente (mismo usuario o correo) con su cuenta de Keycloak
    private async linkOnFirstLogin(claims: IdentityClaims, requestId: string): Promise<User | null> {
        const candidate = await this.userRepository.findUnlinked(claims.username, claims.email);
        if (!candidate) return null;
        // Condicional: si varias solicitudes del primer ingreso llegan a la vez, solo una vincula y audita
        if (await this.userRepository.linkIdentity(candidate.id, claims.sub)) {
            this.#logger.log(`Usuario ${candidate.id} vinculado con su cuenta de Keycloak`);
            void this.auditLog.record(requestId, {
                action: 'USER_IDP_LINKED',
                entity: 'user',
                entityId: candidate.id,
                actorId: candidate.id,
                actorUsername: candidate.username,
            });
        }
        return this.userRepository.findByKeycloakId(claims.sub);
    }

    private requireUser(context: RequestContext, fn: string): AuthUser {
        if (!context.user) throw rpcError(ErrorMessage.ACCOUNT_NOT_ENABLED, LOCATION, fn);
        return context.user;
    }
}
