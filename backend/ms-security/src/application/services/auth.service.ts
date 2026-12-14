import { Injectable, Logger } from '@nestjs/common';
import { IsNull } from 'typeorm';

import { AuditEmitterService } from 'lib/modules/audit';
import { RpcForbiddenException } from 'lib/shared/errors';
import { AuthUser, PermissionKey, ProfileCode } from 'lib/shared';

import { IIdentityClaims } from '../../domain/interfaces/security.interface';
import { UserORM } from '../../infrastructure/dbal/entities';
import { UserORMRepository } from '../../infrastructure/dbal/repository/user.repository';
import { SecurityErrors } from '../../infrastructure/errors/error-message.enum';

/**
 * La autenticación (SEG-01/02/03, bloqueo por intentos, política de contraseña) la resuelve Keycloak.
 * Aquí se traduce la identidad de Keycloak al usuario SGIT con su perfil, permisos y unidades.
 */
@Injectable()
export class AuthService {
    private readonly logger = new Logger(AuthService.name);

    constructor(
        private readonly users: UserORMRepository,
        private readonly audit: AuditEmitterService,
    ) {}

    /** Llamado por el gateway por cada token válido (con caché corta). Denegar por defecto. */
    async resolveIdentity(claims: IIdentityClaims): Promise<AuthUser> {
        let user = await this.users.findByKeycloakId(claims.sub);
        if (!user) user = await this.linkOnFirstLogin(claims);
        if (!user?.active) throw new RpcForbiddenException(SecurityErrors.ACCOUNT_NOT_ENABLED);
        return this.toAuthUser(user);
    }

    /** Inicio de sesión en SGIT tras volver de Keycloak: registra el ingreso y lo audita. */
    async startSession(actor: AuthUser) {
        await this.users.repo.update(actor.sub, { lastLoginAt: new Date() });
        this.audit.record({
            source: 'ms-security',
            action: 'LOGIN',
            entity: 'user',
            entityId: actor.sub,
            actorId: actor.sub,
            actorUsername: actor.username,
        });
        return this.me(actor.sub);
    }

    async me(userId: string): Promise<AuthUser & { email: string }> {
        const user = await this.users.findFull(userId);
        if (!user?.active) throw new RpcForbiddenException(SecurityErrors.ACCOUNT_NOT_ENABLED);
        return { ...this.toAuthUser(user), email: user.email };
    }

    /** Vincula un usuario SGIT existente (mismo usuario o correo) con su cuenta de Keycloak. */
    private async linkOnFirstLogin({ sub, username, email }: IIdentityClaims) {
        const candidate = await this.users.findUnlinked(username, email);
        if (!candidate) return null;
        // Condicional: si varias peticiones del primer ingreso llegan a la vez, solo una vincula y audita.
        const { affected } = await this.users.repo.update({ id: candidate.id, keycloakId: IsNull() }, { keycloakId: sub });
        if (!affected) return this.users.findByKeycloakId(sub);
        this.logger.log(`Usuario ${candidate.username} vinculado con Keycloak (${sub})`);
        this.audit.record({
            source: 'ms-security',
            action: 'USER_IDP_LINKED',
            entity: 'user',
            entityId: candidate.id,
            actorId: candidate.id,
            actorUsername: candidate.username,
        });
        return this.users.findByKeycloakId(sub);
    }

    private toAuthUser(user: UserORM): AuthUser {
        return {
            sub: user.id,
            username: user.username,
            fullName: user.fullName,
            profile: user.profile?.code as ProfileCode,
            permissions: (user.profile?.permissions ?? []).map((p) => p.permission as PermissionKey),
            unitIds: (user.units ?? []).map((u) => u.unitId),
        };
    }
}
