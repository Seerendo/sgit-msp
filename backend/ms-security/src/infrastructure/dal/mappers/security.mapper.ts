import type { Profile } from '../../../domain/interfaces/profile.interface';
import type { User } from '../../../domain/interfaces/user.interface';
import type { ORMProfile } from '../entities/profile.entity';
import type { ORMUser } from '../entities/user.entity';

const permissionsOf = (profile: ORMProfile): string[] => (profile.permissions ?? []).map((permission) => permission.permission).sort();

export function toProfile(entity: ORMProfile): Profile {
    return { id: entity.id, code: entity.code, name: entity.name, description: entity.description, permissions: permissionsOf(entity) };
}

export function toUser(entity: ORMUser): User {
    return {
        id: entity.id,
        username: entity.username,
        email: entity.email,
        fullName: entity.fullName,
        keycloakId: entity.keycloakId,
        profileId: entity.profileId,
        profile: entity.profile
            ? { id: entity.profile.id, code: entity.profile.code, name: entity.profile.name, permissions: permissionsOf(entity.profile) }
            : null,
        active: entity.active,
        lastLoginAt: entity.lastLoginAt?.toISOString() ?? null,
        createdAt: entity.createdAt.toISOString(),
        unitIds: (entity.units ?? []).map((unit) => unit.unitId),
    };
}
