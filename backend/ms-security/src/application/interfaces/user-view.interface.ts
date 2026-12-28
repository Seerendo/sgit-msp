import type { AuthUser } from 'lib/dto/auth-user.interface';

export interface UserView {
    id: string;
    username: string;
    fullName: string;
    email: string;
    active: boolean;
    profile?: { id: string; code: string; name: string };
    lastLoginAt: string | null;
    // ¿Tiene cuenta vinculada en Keycloak?
    identityLinked: boolean;
    createdAt: string;
}

export interface UserDetailView extends UserView {
    unitIds: string[];
}

export interface CurrentUserView extends AuthUser {
    email: string;
}

export interface UserUnitsView {
    userId: string;
    unitIds: string[];
}

export interface ProfilePermissionsView {
    profileId: string;
    permissions: string[];
}
