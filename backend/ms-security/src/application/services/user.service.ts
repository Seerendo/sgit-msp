import { Inject, Injectable } from '@nestjs/common';
import { AUDIT_LOG } from '../../domain/interfaces/audit-log.interface';
import type { AuditLog } from '../../domain/interfaces/audit-log.interface';
import { IDENTITY_PROVIDER } from '../../domain/interfaces/identity-provider.interface';
import type { IdentityAccount, IdentityProvider } from '../../domain/interfaces/identity-provider.interface';
import { PROFILE_REPOSITORY } from '../../domain/interfaces/profile.repository.interface';
import type { ProfileRepository } from '../../domain/interfaces/profile.repository.interface';
import type { Page, User, UserChanges } from '../../domain/interfaces/user.interface';
import { USER_REPOSITORY } from '../../domain/interfaces/user.repository.interface';
import type { UserRepository } from '../../domain/interfaces/user.repository.interface';
import { toPage } from '../../domain/services/pages';
import { satisfiesPasswordPolicy } from '../../domain/services/password-policy';
import { ErrorMessage } from 'lib/errors/error-message.enum';
import { rpcError, toRpcException } from 'lib/errors/rpc-error.helper';
import type { CreateUserDto, ListUsersDto, UpdateUserDto, UpdateUserUnitsDto } from '../dtos/user.dto';
import type { UserDetailView, UserUnitsView, UserView } from '../interfaces/user-view.interface';
import type { RequestContext } from '../interfaces/request-context.interface';
import { toUserDetailView, toUserView } from '../mappers/user-view.mapper';

const LOCATION = 'UserService';

/** Administración de usuarios (ADM-01) y de sus unidades asignadas (ADM-03). */
@Injectable()
export class UserService {
    constructor(
        @Inject(USER_REPOSITORY) private readonly userRepository: UserRepository,
        @Inject(PROFILE_REPOSITORY) private readonly profileRepository: ProfileRepository,
        @Inject(IDENTITY_PROVIDER) private readonly identityProvider: IdentityProvider,
        @Inject(AUDIT_LOG) private readonly auditLog: AuditLog,
    ) {}

    async list(query: ListUsersDto): Promise<Page<UserView>> {
        try {
            const pagination = { page: query.page, size: query.size };
            const [users, total] = await this.userRepository.findPage(query.search, pagination);
            return toPage(users.map(toUserView), total, pagination);
        } catch (error) {
            throw toRpcException(error, LOCATION, 'list');
        }
    }

    async find(id: string): Promise<UserDetailView> {
        try {
            return toUserDetailView(await this.existing(id, 'find'));
        } catch (error) {
            throw toRpcException(error, LOCATION, 'find');
        }
    }

    // Usuario único. Se crea primero en Keycloak (contraseña temporal) y luego en SGIT; si SGIT falla, se compensa
    async create(data: CreateUserDto, context: RequestContext): Promise<UserDetailView> {
        try {
            const account: IdentityAccount = {
                username: data.username.trim(),
                email: data.email.trim().toLowerCase(),
                fullName: data.fullName.trim(),
                enabled: data.active ?? true,
            };
            if (await this.userRepository.existsUsernameOrEmail(account.username, account.email))
                throw rpcError(ErrorMessage.USER_ALREADY_EXISTS, LOCATION, 'create');
            await this.assertProfile(data.profileId, 'create');
            if (!data.password) throw rpcError(ErrorMessage.PASSWORD_REQUIRED, LOCATION, 'create');
            this.assertPassword(data.password, account.username, 'create');
            if (await this.identityProvider.findIdByUsername(account.username)) throw rpcError(ErrorMessage.USER_ALREADY_EXISTS, LOCATION, 'create');

            const keycloakId = await this.identityProvider.createAccount(account, data.password);
            let user: User;
            try {
                user = await this.userRepository.create({
                    username: account.username,
                    email: account.email,
                    fullName: account.fullName,
                    profileId: data.profileId,
                    active: account.enabled,
                    keycloakId,
                });
            } catch (error) {
                await this.identityProvider.deleteAccount(keycloakId).catch(() => undefined);
                throw error;
            }
            const view = toUserDetailView(await this.existing(user.id, 'create'));
            void this.audit(context, 'USER_CREATED', user.id, null, view);
            return view;
        } catch (error) {
            throw toRpcException(error, LOCATION, 'create');
        }
    }

    // Desactivación en lugar de eliminación (RN-13). Los cambios de identidad se replican en Keycloak
    async update(data: UpdateUserDto, context: RequestContext): Promise<UserDetailView> {
        try {
            const current = await this.existing(data.id, 'update');
            if ((data.username || data.email) && (await this.userRepository.existsUsernameOrEmail(data.username, data.email, current.id))) {
                throw rpcError(ErrorMessage.USER_ALREADY_EXISTS, LOCATION, 'update');
            }
            if (data.profileId) await this.assertProfile(data.profileId, 'update');
            if (data.password) this.assertPassword(data.password, data.username ?? current.username, 'update');

            const changes: UserChanges = {};
            if (data.username) changes.username = data.username.trim();
            if (data.email) changes.email = data.email.trim().toLowerCase();
            if (data.fullName) changes.fullName = data.fullName.trim();
            if (data.profileId) changes.profileId = data.profileId;
            if (data.active !== undefined) changes.active = data.active;

            const keycloakId = await this.syncIdentity(current, changes, data.password);
            if (keycloakId) changes.keycloakId = keycloakId;
            if (Object.keys(changes).length) await this.userRepository.update(current.id, changes);

            const after = toUserDetailView(await this.existing(current.id, 'update'));
            void this.audit(context, 'USER_UPDATED', current.id, toUserDetailView(current), after);
            return after;
        } catch (error) {
            throw toRpcException(error, LOCATION, 'update');
        }
    }

    async getUnits(userId: string): Promise<string[]> {
        try {
            return await this.userRepository.findUnitIds(userId);
        } catch (error) {
            throw toRpcException(error, LOCATION, 'getUnits');
        }
    }

    // Asignación múltiple explícita: reemplaza el conjunto
    async updateUnits(data: UpdateUserUnitsDto, context: RequestContext): Promise<UserUnitsView> {
        try {
            await this.existing(data.userId, 'updateUnits');
            const before = await this.userRepository.findUnitIds(data.userId);
            const unitIds = [...new Set(data.unitIds)];
            await this.userRepository.replaceUnits(data.userId, unitIds);
            void this.audit(context, 'USER_UNITS_ASSIGNED', data.userId, { unitIds: before }, { unitIds });
            return { userId: data.userId, unitIds };
        } catch (error) {
            throw toRpcException(error, LOCATION, 'updateUnits');
        }
    }

    // Replica en Keycloak los cambios de identidad. Devuelve el id de la cuenta si hubo que vincularla ahora
    private async syncIdentity(current: User, changes: UserChanges, password: string | undefined): Promise<string | null> {
        const identity: Partial<IdentityAccount> = {
            username: changes.username,
            email: changes.email,
            fullName: changes.fullName,
            enabled: changes.active,
        };
        if (current.keycloakId) {
            if (Object.values(identity).some((value) => value !== undefined)) await this.identityProvider.updateAccount(current.keycloakId, identity);
            if (password) await this.identityProvider.setTemporaryPassword(current.keycloakId, password);
            if (changes.active === false) await this.identityProvider.logout(current.keycloakId);
            return null;
        }
        if (!password) return null;
        // Usuario anterior a la integración con Keycloak: se aprovisiona su cuenta ahora
        const merged: IdentityAccount = {
            username: changes.username ?? current.username,
            email: changes.email ?? current.email,
            fullName: changes.fullName ?? current.fullName,
            enabled: changes.active ?? current.active,
        };
        const existingId = await this.identityProvider.findIdByUsername(merged.username);
        if (!existingId) return this.identityProvider.createAccount(merged, password);
        await this.identityProvider.updateAccount(existingId, { email: merged.email, fullName: merged.fullName, enabled: merged.enabled });
        await this.identityProvider.setTemporaryPassword(existingId, password);
        return existingId;
    }

    private async existing(id: string, fn: string): Promise<User> {
        const user = await this.userRepository.findById(id);
        if (!user) throw rpcError(ErrorMessage.USER_NOT_FOUND, LOCATION, fn);
        return user;
    }

    private async assertProfile(profileId: string, fn: string): Promise<void> {
        if (!(await this.profileRepository.findById(profileId))) throw rpcError(ErrorMessage.PROFILE_NOT_FOUND, LOCATION, fn);
    }

    private assertPassword(password: string, username: string, fn: string): void {
        if (!satisfiesPasswordPolicy(password, username)) throw rpcError(ErrorMessage.PASSWORD_POLICY, LOCATION, fn);
    }

    private audit(context: RequestContext, action: string, userId: string, before: object | null, after: object): Promise<void> {
        return this.auditLog.record(context.requestId, {
            action,
            entity: 'user',
            entityId: userId,
            actorId: context.user?.sub,
            actorUsername: context.user?.username,
            before: before,
            after: after,
        });
    }
}
