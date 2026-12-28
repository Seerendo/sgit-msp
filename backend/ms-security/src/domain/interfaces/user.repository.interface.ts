import type { NewUser, Pagination, User, UserChanges } from './user.interface';

// Token de inyección: las interfaces no existen en tiempo de ejecución
export const USER_REPOSITORY = Symbol('USER_REPOSITORY');

/** Puerto de usuarios SGIT. La implementación vive en infraestructura. */
export interface UserRepository {
    // Usuarios con su perfil (sin permisos ni unidades), ordenados por usuario
    findPage(search: string | undefined, pagination: Pagination): Promise<[User[], number]>;
    // Usuario completo: perfil con permisos y unidades asignadas
    findById(id: string): Promise<User | null>;
    findByKeycloakId(keycloakId: string): Promise<User | null>;
    findByUsername(username: string): Promise<User | null>;
    // Usuario aún no vinculado a Keycloak con el mismo usuario o correo (primer ingreso)
    findUnlinked(username: string, email: string | undefined): Promise<User | null>;
    // ¿Otro usuario usa ya ese nombre de usuario o correo? Sin distinguir mayúsculas
    existsUsernameOrEmail(username: string | undefined, email: string | undefined, exceptId?: string): Promise<boolean>;
    create(user: NewUser): Promise<User>;
    update(id: string, changes: UserChanges): Promise<void>;
    // Vincula la cuenta de Keycloak solo si el usuario sigue sin vincular; false si otra solicitud se adelantó
    linkIdentity(id: string, keycloakId: string): Promise<boolean>;
    touchLastLogin(id: string): Promise<void>;
    findUnitIds(userId: string): Promise<string[]>;
    // Reemplaza el conjunto completo de unidades asignadas
    replaceUnits(userId: string, unitIds: string[]): Promise<void>;
}
