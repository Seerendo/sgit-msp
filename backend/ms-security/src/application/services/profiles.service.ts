import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';

import { AuditEmitterService } from 'lib/modules/audit';
import { AuthUser, PERMISSION_CATALOG } from 'lib/shared';
import { RpcBadRequestException, RpcNotFoundException } from 'lib/shared/errors';

import { ProfileORM, ProfilePermissionORM } from '../../infrastructure/dbal/entities';
import { SecurityErrors } from '../../infrastructure/errors/error-message.enum';

const VALID_PERMISSIONS = new Set(Object.entries(PERMISSION_CATALOG).flatMap(([m, actions]) => actions.map((a) => `${m}:${a}`)));

@Injectable()
export class ProfilesService {
    constructor(
        @InjectRepository(ProfileORM) private readonly profiles: Repository<ProfileORM>,
        private readonly dataSource: DataSource,
        private readonly audit: AuditEmitterService,
    ) {}

    async list() {
        const rows = await this.profiles.find({ relations: { permissions: true }, order: { name: 'ASC' } });
        return rows.map((p) => ({
            id: p.id,
            code: p.code,
            name: p.name,
            description: p.description,
            permissions: p.permissions.map((x) => x.permission).sort(),
        }));
    }

    permissionsCatalog() {
        return PERMISSION_CATALOG;
    }

    /** ADM-02: denegar por defecto; se guarda el conjunto completo de permisos concedidos. */
    async setPermissions(profileId: string, permissions: string[], actor: AuthUser) {
        const profile = await this.profiles.findOne({ where: { id: profileId }, relations: { permissions: true } });
        if (!profile) throw new RpcNotFoundException(SecurityErrors.PROFILE_NOT_FOUND);
        const invalid = permissions.filter((p) => !VALID_PERMISSIONS.has(p));
        if (invalid.length) throw new RpcBadRequestException(SecurityErrors.INVALID_PERMISSION, invalid);

        const unique = [...new Set(permissions)];
        await this.dataSource.transaction(async (em) => {
            await em.delete(ProfilePermissionORM, { profileId });
            if (unique.length)
                await em.insert(
                    ProfilePermissionORM,
                    unique.map((permission) => ({ profileId, permission })),
                );
        });
        this.audit.record({
            source: 'ms-security',
            action: 'PROFILE_PERMISSIONS_UPDATED',
            entity: 'profile',
            entityId: profileId,
            actorId: actor?.sub,
            actorUsername: actor?.username,
            before: { permissions: profile.permissions.map((p) => p.permission) },
            after: { permissions: unique },
        });
        return { profileId, permissions: unique.sort() };
    }
}
