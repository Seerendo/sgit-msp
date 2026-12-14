import { Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';

import { SecurityPattern } from 'lib/modules/proxy';
import { BasePayload } from 'lib/shared';

import { IUserData, IUserUnitsData } from '../../domain/interfaces/security.interface';
import { ProfilesService } from '../services/profiles.service';
import { UsersService } from '../services/users.service';

@Controller()
export class UsersController {
    constructor(
        private readonly usersService: UsersService,
        private readonly profilesService: ProfilesService,
    ) {}

    @MessagePattern(SecurityPattern.SEC_USERS_PAGINATED)
    paginate(@Payload() payload: BasePayload<{ page?: number; size?: number; search?: string }>) {
        return this.usersService.paginate(payload.data ?? {});
    }

    @MessagePattern(SecurityPattern.SEC_USER_FIND)
    find(@Payload() payload: BasePayload<{ id: string }>) {
        return this.usersService.find(payload.data.id);
    }

    @MessagePattern(SecurityPattern.SEC_USER_CREATE)
    create(@Payload() payload: BasePayload<IUserData>) {
        return this.usersService.create(payload.data, payload.user);
    }

    @MessagePattern(SecurityPattern.SEC_USER_UPDATE)
    update(@Payload() payload: BasePayload<{ id: string; changes: Partial<IUserData> }>) {
        return this.usersService.update(payload.data.id, payload.data.changes, payload.user);
    }

    @MessagePattern(SecurityPattern.SEC_USER_UNITS_GET)
    getUnits(@Payload() payload: BasePayload<{ userId: string }>) {
        return this.usersService.getUnits(payload.data.userId);
    }

    @MessagePattern(SecurityPattern.SEC_USER_UNITS_SET)
    setUnits(@Payload() payload: BasePayload<IUserUnitsData>) {
        return this.usersService.setUnits(payload.data, payload.user);
    }

    @MessagePattern(SecurityPattern.SEC_PROFILES_LIST)
    profiles() {
        return this.profilesService.list();
    }

    @MessagePattern(SecurityPattern.SEC_PERMISSIONS_CATALOG)
    permissionsCatalog() {
        return this.profilesService.permissionsCatalog();
    }

    @MessagePattern(SecurityPattern.SEC_PROFILE_SET_PERMISSIONS)
    setPermissions(@Payload() payload: BasePayload<{ profileId: string; permissions: string[] }>) {
        return this.profilesService.setPermissions(payload.data.profileId, payload.data.permissions, payload.user);
    }
}
