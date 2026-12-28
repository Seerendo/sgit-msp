import { Controller } from '@nestjs/common';
import { MessagePattern, Payload, Transport } from '@nestjs/microservices';
import type { PERMISSION_CATALOG } from '../../domain/constants/permissions';
import type { Profile } from '../../domain/interfaces/profile.interface';
import type { Page } from '../../domain/interfaces/user.interface';
import type { AuthUser } from 'lib/dto/auth-user.interface';
import { rpcValidationPipe } from 'lib/validation/rpc-validation.pipe';
import { GetAuthUserDto } from '../dtos/identity.dto';
import { UpdateProfilePermissionsDto } from '../dtos/profile.dto';
import { CreateUserDto, ListUsersDto, UpdateUserDto, UpdateUserUnitsDto, UserIdDto, UserUnitsDto } from '../dtos/user.dto';
import type { CurrentUserView, ProfilePermissionsView, UserDetailView, UserUnitsView, UserView } from '../interfaces/user-view.interface';
import { AuthService } from '../services/auth.service';
import { ProfileService } from '../services/profile.service';
import { UserService } from '../services/user.service';

@Controller()
export class SecurityController {
    constructor(
        private readonly authService: AuthService,
        private readonly userService: UserService,
        private readonly profileService: ProfileService,
    ) {}

    @MessagePattern('GET_AUTH_USER', Transport.TCP)
    async getAuthUser(@Payload('body', rpcValidationPipe) body: GetAuthUserDto, @Payload('requestId') requestId: string): Promise<AuthUser> {
        return this.authService.resolveIdentity(body, requestId);
    }

    @MessagePattern('CREATE_SESSION', Transport.TCP)
    async createSession(@Payload('requestId') requestId: string, @Payload('user') user: AuthUser): Promise<CurrentUserView> {
        return this.authService.startSession({ requestId, user });
    }

    @MessagePattern('GET_CURRENT_USER', Transport.TCP)
    async getCurrentUser(@Payload('requestId') requestId: string, @Payload('user') user: AuthUser): Promise<CurrentUserView> {
        return this.authService.me({ requestId, user });
    }

    @MessagePattern('LIST_USERS', Transport.TCP)
    async listUsers(@Payload('body', rpcValidationPipe) body: ListUsersDto): Promise<Page<UserView>> {
        return this.userService.list(body);
    }

    @MessagePattern('GET_USER', Transport.TCP)
    async getUser(@Payload('body', rpcValidationPipe) body: UserIdDto): Promise<UserDetailView> {
        return this.userService.find(body.id);
    }

    @MessagePattern('CREATE_USER', Transport.TCP)
    async createUser(
        @Payload('body', rpcValidationPipe) body: CreateUserDto,
        @Payload('requestId') requestId: string,
        @Payload('user') user: AuthUser,
    ): Promise<UserDetailView> {
        return this.userService.create(body, { requestId, user });
    }

    @MessagePattern('UPDATE_USER', Transport.TCP)
    async updateUser(
        @Payload('body', rpcValidationPipe) body: UpdateUserDto,
        @Payload('requestId') requestId: string,
        @Payload('user') user: AuthUser,
    ): Promise<UserDetailView> {
        return this.userService.update(body, { requestId, user });
    }

    @MessagePattern('GET_USER_UNITS', Transport.TCP)
    async getUserUnits(@Payload('body', rpcValidationPipe) body: UserUnitsDto): Promise<string[]> {
        return this.userService.getUnits(body.userId);
    }

    @MessagePattern('UPDATE_USER_UNITS', Transport.TCP)
    async updateUserUnits(
        @Payload('body', rpcValidationPipe) body: UpdateUserUnitsDto,
        @Payload('requestId') requestId: string,
        @Payload('user') user: AuthUser,
    ): Promise<UserUnitsView> {
        return this.userService.updateUnits(body, { requestId, user });
    }

    @MessagePattern('LIST_PROFILES', Transport.TCP)
    async listProfiles(): Promise<Profile[]> {
        return this.profileService.list();
    }

    @MessagePattern('LIST_PERMISSIONS', Transport.TCP)
    listPermissions(): typeof PERMISSION_CATALOG {
        return this.profileService.permissionsCatalog();
    }

    @MessagePattern('UPDATE_PROFILE_PERMISSIONS', Transport.TCP)
    async updateProfilePermissions(
        @Payload('body', rpcValidationPipe) body: UpdateProfilePermissionsDto,
        @Payload('requestId') requestId: string,
        @Payload('user') user: AuthUser,
    ): Promise<ProfilePermissionsView> {
        return this.profileService.updatePermissions(body, { requestId, user });
    }
}
