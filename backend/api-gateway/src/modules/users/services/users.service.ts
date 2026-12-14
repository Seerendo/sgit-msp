import { BadRequestException, Injectable } from '@nestjs/common';

import { OrganizationPattern, SecurityPattern } from 'lib/modules/proxy';
import { AuthUser } from 'lib/shared';

import { IdentityService } from '../../common/services/identity.service';
import { MsClientService } from '../../common/services/ms-client.service';
import { CreateUserDto, SetProfilePermissionsDto, SetUserUnitsDto, UpdateUserDto, UserQueryDto } from '../dto/users.dto';

@Injectable()
export class UsersService {
    constructor(
        private readonly ms: MsClientService,
        private readonly identity: IdentityService,
    ) {}

    /** Tras cambiar estado, perfil, permisos o unidades, las sesiones abiertas los releen de inmediato. */
    private async refreshing<T>(op: Promise<T>): Promise<T> {
        const result = await op;
        this.identity.invalidateAll();
        return result;
    }

    paginate(query: UserQueryDto, user: AuthUser) {
        return this.ms.send(this.ms.security, SecurityPattern.SEC_USERS_PAGINATED, query, user);
    }
    find(id: string, user: AuthUser) {
        return this.ms.send(this.ms.security, SecurityPattern.SEC_USER_FIND, { id }, user);
    }
    create(dto: CreateUserDto, user: AuthUser) {
        return this.ms.send(this.ms.security, SecurityPattern.SEC_USER_CREATE, dto, user);
    }
    update(id: string, dto: UpdateUserDto, user: AuthUser) {
        return this.refreshing(this.ms.send(this.ms.security, SecurityPattern.SEC_USER_UPDATE, { id, changes: dto }, user));
    }
    getUnits(userId: string, user: AuthUser) {
        return this.ms.send(this.ms.security, SecurityPattern.SEC_USER_UNITS_GET, { userId }, user);
    }
    /** ADM-03: solo se asignan unidades organizacionales existentes. */
    async setUnits(userId: string, dto: SetUserUnitsDto, user: AuthUser) {
        const unitIds = [...new Set(dto.unitIds)];
        if (unitIds.length) {
            const found = await this.ms.send<{ id: string }[]>(this.ms.organization, OrganizationPattern.ORG_UNITS_BY_IDS, { ids: unitIds }, user);
            const known = new Set((found ?? []).map((u) => u.id));
            const missing = unitIds.filter((id) => !known.has(id));
            if (missing.length) throw new BadRequestException({ message: 'Unidades organizacionales inexistentes', data: missing });
        }
        return this.refreshing(this.ms.send(this.ms.security, SecurityPattern.SEC_USER_UNITS_SET, { userId, unitIds }, user));
    }
    profiles(user: AuthUser) {
        return this.ms.send(this.ms.security, SecurityPattern.SEC_PROFILES_LIST, {}, user);
    }
    permissionsCatalog(user: AuthUser) {
        return this.ms.send(this.ms.security, SecurityPattern.SEC_PERMISSIONS_CATALOG, {}, user);
    }
    setPermissions(profileId: string, dto: SetProfilePermissionsDto, user: AuthUser) {
        return this.refreshing(
            this.ms.send(this.ms.security, SecurityPattern.SEC_PROFILE_SET_PERMISSIONS, { profileId, permissions: dto.permissions }, user),
        );
    }
}
