import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';

import { AuditEmitterService } from 'lib/modules/audit';
import { AuthUser, pageParams, toPaginated } from 'lib/shared';
import { RpcBadRequestException, RpcConflictException, RpcNotFoundException } from 'lib/shared/errors';

import { IUserData, IUserUnitsData } from '../../domain/interfaces/security.interface';
import { ProfileORM, UserORM, UserUnitORM } from '../../infrastructure/dbal/entities';
import { UserORMRepository } from '../../infrastructure/dbal/repository/user.repository';
import { KeycloakAdminService } from '../../infrastructure/keycloak/keycloak-admin.service';
import { SecurityErrors } from '../../infrastructure/errors/error-message.enum';
import { PasswordService } from './password.service';

@Injectable()
export class UsersService {
    constructor(
        private readonly users: UserORMRepository,
        private readonly passwords: PasswordService,
        private readonly keycloak: KeycloakAdminService,
        private readonly audit: AuditEmitterService,
        private readonly dataSource: DataSource,
        @InjectRepository(ProfileORM) private readonly profiles: Repository<ProfileORM>,
        @InjectRepository(UserUnitORM) private readonly userUnits: Repository<UserUnitORM>,
    ) {}

    async paginate(params: { page?: number; size?: number; search?: string }) {
        const { page, size, skip, take } = pageParams(params.page, params.size);
        const [rows, total] = await this.users.paginate(params.search, skip, take);
        return toPaginated(
            rows.map((u) => this.toView(u)),
            total,
            page,
            size,
        );
    }

    async find(id: string) {
        const user = await this.users.findFull(id);
        if (!user) throw new RpcNotFoundException(SecurityErrors.USER_NOT_FOUND);
        return { ...this.toView(user), unitIds: user.units.map((u) => u.unitId) };
    }

    /** ADM-01: usuario único. Se crea primero en Keycloak (contraseña temporal) y luego en SGIT. */
    async create(data: IUserData, actor: AuthUser) {
        const username = data.username.trim();
        const email = data.email.trim().toLowerCase();
        const fullName = data.fullName.trim();
        await this.assertUnique(username, email);
        await this.assertProfile(data.profileId);
        if (!data.password) throw new RpcBadRequestException(SecurityErrors.PASSWORD_REQUIRED);
        this.passwords.assertPolicy(data.password, username);

        const active = data.active ?? true;
        const existing = await this.keycloak.findByUsername(username);
        if (existing) throw new RpcConflictException(SecurityErrors.USER_EXISTS);
        const keycloakId = await this.keycloak.createUser({ username, email, fullName, enabled: active }, data.password);
        let savedId: string;
        try {
            const saved = await this.users.repo.save(
                this.users.repo.create({ username, email, fullName, profileId: data.profileId, active, keycloakId }),
            );
            savedId = saved.id;
        } catch (error) {
            await this.keycloak.deleteUser(keycloakId).catch(() => undefined); // compensación
            throw error;
        }
        const view = await this.find(savedId);
        this.audit.record({
            source: 'ms-security',
            action: 'USER_CREATED',
            entity: 'user',
            entityId: savedId,
            actorId: actor?.sub,
            actorUsername: actor?.username,
            after: view,
        });
        return view;
    }

    /** ADM-01: desactivación en lugar de eliminación (RN-13). Los cambios de identidad se replican en Keycloak. */
    async update(id: string, data: Partial<IUserData>, actor: AuthUser) {
        const before = await this.find(id);
        const current = await this.users.repo.findOneBy({ id });
        if (data.username || data.email) await this.assertUnique(data.username, data.email, id);
        if (data.profileId) await this.assertProfile(data.profileId);
        if (data.password) this.passwords.assertPolicy(data.password, data.username ?? current.username);

        const patch: Partial<UserORM> = {};
        if (data.username) patch.username = data.username.trim();
        if (data.email) patch.email = data.email.trim().toLowerCase();
        if (data.fullName) patch.fullName = data.fullName.trim();
        if (data.profileId) patch.profileId = data.profileId;
        if (data.active !== undefined) patch.active = data.active;

        const identity = { username: patch.username, email: patch.email, fullName: patch.fullName, enabled: patch.active };
        if (current.keycloakId) {
            if (Object.values(identity).some((v) => v !== undefined)) await this.keycloak.updateUser(current.keycloakId, identity);
            if (data.password) await this.keycloak.setTemporaryPassword(current.keycloakId, data.password);
            if (data.active === false) await this.keycloak.logout(current.keycloakId);
        } else if (data.password) {
            // Usuario sin cuenta en Keycloak (anterior a la integración): se aprovisiona ahora.
            const merged = { ...current, ...patch };
            const existing = await this.keycloak.findByUsername(merged.username);
            if (existing) {
                patch.keycloakId = existing.id;
                await this.keycloak.updateUser(existing.id, { email: merged.email, fullName: merged.fullName, enabled: merged.active });
                await this.keycloak.setTemporaryPassword(existing.id, data.password);
            } else {
                patch.keycloakId = await this.keycloak.createUser(
                    { username: merged.username, email: merged.email, fullName: merged.fullName, enabled: merged.active },
                    data.password,
                );
            }
        }

        if (Object.keys(patch).length) await this.users.repo.update(id, patch);
        const after = await this.find(id);
        this.audit.record({
            source: 'ms-security',
            action: 'USER_UPDATED',
            entity: 'user',
            entityId: id,
            actorId: actor?.sub,
            actorUsername: actor?.username,
            before,
            after,
        });
        return after;
    }

    getUnits(userId: string) {
        return this.userUnits.find({ where: { userId } }).then((rows) => rows.map((r) => r.unitId));
    }

    /** ADM-03: asignación múltiple explícita (reemplaza el conjunto). */
    async setUnits({ userId, unitIds }: IUserUnitsData, actor: AuthUser) {
        await this.find(userId);
        const before = await this.getUnits(userId);
        const unique = [...new Set(unitIds ?? [])];
        await this.dataSource.transaction(async (em) => {
            await em.delete(UserUnitORM, { userId });
            if (unique.length)
                await em.insert(
                    UserUnitORM,
                    unique.map((unitId) => ({ userId, unitId })),
                );
        });
        this.audit.record({
            source: 'ms-security',
            action: 'USER_UNITS_ASSIGNED',
            entity: 'user',
            entityId: userId,
            actorId: actor?.sub,
            actorUsername: actor?.username,
            before: { unitIds: before },
            after: { unitIds: unique },
        });
        return { userId, unitIds: unique };
    }

    private async assertUnique(username?: string, email?: string, exceptId?: string) {
        const qb = this.users.repo.createQueryBuilder('u').where('(LOWER(u.username) = LOWER(:username) OR LOWER(u.email) = LOWER(:email))', {
            username: username ?? '',
            email: email ?? '',
        });
        if (exceptId) qb.andWhere('u.id <> :exceptId', { exceptId });
        if (await qb.getExists()) throw new RpcConflictException(SecurityErrors.USER_EXISTS);
    }

    private async assertProfile(profileId: string) {
        if (!(await this.profiles.existsBy({ id: profileId }))) throw new RpcNotFoundException(SecurityErrors.PROFILE_NOT_FOUND);
    }

    private toView(u: any) {
        return {
            id: u.id,
            username: u.username,
            fullName: u.fullName,
            email: u.email,
            active: u.active,
            profile: u.profile ? { id: u.profile.id, code: u.profile.code, name: u.profile.name } : undefined,
            lastLoginAt: u.lastLoginAt,
            identityLinked: !!u.keycloakId,
            createdAt: u.createdAt,
        };
    }
}
