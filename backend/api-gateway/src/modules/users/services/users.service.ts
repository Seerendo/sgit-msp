import { BadRequestException, Injectable } from '@nestjs/common';

import type { RequestContext } from 'lib/context/request-context';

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

    paginate(query: UserQueryDto, requestContext: RequestContext) {
        return this.ms.send('SECURITY', 'LIST_USERS', query, requestContext);
    }
    find(id: string, requestContext: RequestContext) {
        return this.ms.send('SECURITY', 'GET_USER', { id }, requestContext);
    }
    create(dto: CreateUserDto, requestContext: RequestContext) {
        return this.ms.send('SECURITY', 'CREATE_USER', dto, requestContext);
    }
    update(id: string, dto: UpdateUserDto, requestContext: RequestContext) {
        return this.refreshing(this.ms.send('SECURITY', 'UPDATE_USER', { id, ...dto }, requestContext));
    }
    getUnits(userId: string, requestContext: RequestContext) {
        return this.ms.send('SECURITY', 'GET_USER_UNITS', { userId }, requestContext);
    }
    /** ADM-03: solo se asignan unidades organizacionales existentes. */
    async setUnits(userId: string, dto: SetUserUnitsDto, requestContext: RequestContext) {
        const unitIds = [...new Set(dto.unitIds)];
        if (unitIds.length) {
            const found = await this.ms.send<{ id: string }[]>('ORGANIZATION', 'LIST_UNITS_BY_IDS', { ids: unitIds }, requestContext);
            const known = new Set((found ?? []).map((u) => u.id));
            const missing = unitIds.filter((id) => !known.has(id));
            if (missing.length) throw new BadRequestException({ message: 'Unidades organizacionales inexistentes', data: missing });
        }
        return this.refreshing(this.ms.send('SECURITY', 'UPDATE_USER_UNITS', { userId, unitIds }, requestContext));
    }
    profiles(requestContext: RequestContext) {
        return this.ms.send('SECURITY', 'LIST_PROFILES', {}, requestContext);
    }
    permissionsCatalog(requestContext: RequestContext) {
        return this.ms.send('SECURITY', 'LIST_PERMISSIONS', {}, requestContext);
    }
    setPermissions(profileId: string, dto: SetProfilePermissionsDto, requestContext: RequestContext) {
        return this.refreshing(this.ms.send('SECURITY', 'UPDATE_PROFILE_PERMISSIONS', { profileId, permissions: dto.permissions }, requestContext));
    }
}
