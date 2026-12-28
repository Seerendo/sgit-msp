import type { User } from '../../domain/interfaces/user.interface';
import type { AuthUser } from 'lib/dto/auth-user.interface';
import type { UserDetailView, UserView } from '../interfaces/user-view.interface';

export function toUserView(user: User): UserView {
    return {
        id: user.id,
        username: user.username,
        fullName: user.fullName,
        email: user.email,
        active: user.active,
        profile: user.profile ? { id: user.profile.id, code: user.profile.code, name: user.profile.name } : undefined,
        lastLoginAt: user.lastLoginAt,
        identityLinked: !!user.keycloakId,
        createdAt: user.createdAt,
    };
}

export const toUserDetailView = (user: User): UserDetailView => ({ ...toUserView(user), unitIds: user.unitIds });

// Identidad que el gateway adjunta a cada solicitud: perfil, permisos y unidades
export function toAuthUser(user: User): AuthUser {
    return {
        sub: user.id,
        username: user.username,
        fullName: user.fullName,
        profile: user.profile?.code ?? '',
        permissions: user.profile?.permissions ?? [],
        unitIds: user.unitIds,
    };
}
