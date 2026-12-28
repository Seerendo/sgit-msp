import { Inject, Injectable } from '@nestjs/common';
import { PERMISSION_CATALOG } from '../../domain/constants/permissions';
import { AUDIT_LOG } from '../../domain/interfaces/audit-log.interface';
import type { AuditLog } from '../../domain/interfaces/audit-log.interface';
import type { Profile } from '../../domain/interfaces/profile.interface';
import { PROFILE_REPOSITORY } from '../../domain/interfaces/profile.repository.interface';
import type { ProfileRepository } from '../../domain/interfaces/profile.repository.interface';
import { unknownPermissions } from '../../domain/services/permission-rules';
import { ErrorMessage } from 'lib/errors/error-message.enum';
import { rpcError, toRpcException } from 'lib/errors/rpc-error.helper';
import type { UpdateProfilePermissionsDto } from '../dtos/profile.dto';
import type { ProfilePermissionsView } from '../interfaces/user-view.interface';
import type { RequestContext } from '../interfaces/request-context.interface';

const LOCATION = 'ProfileService';

/** Perfiles y matriz de permisos (ADM-02). */
@Injectable()
export class ProfileService {
    constructor(
        @Inject(PROFILE_REPOSITORY) private readonly profileRepository: ProfileRepository,
        @Inject(AUDIT_LOG) private readonly auditLog: AuditLog,
    ) {}

    async list(): Promise<Profile[]> {
        try {
            return await this.profileRepository.findAll();
        } catch (error) {
            throw toRpcException(error, LOCATION, 'list');
        }
    }

    permissionsCatalog(): typeof PERMISSION_CATALOG {
        return PERMISSION_CATALOG;
    }

    // Denegar por defecto: se guarda el conjunto completo de permisos concedidos
    async updatePermissions(data: UpdateProfilePermissionsDto, context: RequestContext): Promise<ProfilePermissionsView> {
        try {
            const profile = await this.profileRepository.findById(data.profileId);
            if (!profile) throw rpcError(ErrorMessage.PROFILE_NOT_FOUND, LOCATION, 'updatePermissions');
            const invalid = unknownPermissions(data.permissions);
            if (invalid.length) throw rpcError(ErrorMessage.INVALID_PERMISSION, LOCATION, 'updatePermissions', invalid);
            const permissions = [...new Set(data.permissions)].sort();
            await this.profileRepository.replacePermissions(profile.id, permissions);
            void this.auditLog.record(context.requestId, {
                action: 'PROFILE_PERMISSIONS_UPDATED',
                entity: 'profile',
                entityId: profile.id,
                actorId: context.user?.sub,
                actorUsername: context.user?.username,
                before: { permissions: profile.permissions },
                after: { permissions },
            });
            return { profileId: profile.id, permissions };
        } catch (error) {
            throw toRpcException(error, LOCATION, 'updatePermissions');
        }
    }
}
