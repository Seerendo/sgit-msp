import type { IdentityProvider } from '../../domain/interfaces/identity-provider.interface';
import type { ProfileRepository } from '../../domain/interfaces/profile.repository.interface';
import type { User } from '../../domain/interfaces/user.interface';
import type { UserRepository } from '../../domain/interfaces/user.repository.interface';
import { RpcBaseException } from 'lib/errors/rpc-base-exception';
import { UserService } from './user.service';

// Dobles de prueba como propiedades jest.Mock (no métodos), para poder verificarlos sin desligar `this`
type MockOf<T> = { [K in keyof T]: jest.Mock };

const user: User = {
    id: 'u1',
    username: 'ana',
    email: 'ana@example.org',
    fullName: 'Ana Pérez',
    keycloakId: 'kc1',
    profileId: 'p1',
    profile: { id: 'p1', code: 'REGISTRADOR', name: 'Registrador', permissions: [] },
    active: true,
    lastLoginAt: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    unitIds: [],
};
const context = { requestId: 'r1' };
const newUser = { username: 'luis', fullName: 'Luis', email: 'Luis@Example.org', profileId: 'p1', password: 'Segura#2026x' };
const statusOf = async (promise: Promise<unknown>): Promise<number | undefined> => {
    try {
        await promise;
        return undefined;
    } catch (error) {
        return error instanceof RpcBaseException ? (error.getError() as { httpStatus: number }).httpStatus : -1;
    }
};

describe('UserService', () => {
    let users: MockOf<UserRepository>;
    let profiles: MockOf<Pick<ProfileRepository, 'findById'>>;
    let identity: MockOf<IdentityProvider>;
    let service: UserService;

    beforeEach(() => {
        users = {
            findPage: jest.fn(),
            findById: jest.fn().mockResolvedValue(user),
            findByKeycloakId: jest.fn(),
            findByUsername: jest.fn(),
            findUnlinked: jest.fn(),
            existsUsernameOrEmail: jest.fn().mockResolvedValue(false),
            create: jest.fn().mockResolvedValue(user),
            update: jest.fn(),
            linkIdentity: jest.fn(),
            touchLastLogin: jest.fn(),
            findUnitIds: jest.fn().mockResolvedValue([]),
            replaceUnits: jest.fn(),
        };
        profiles = { findById: jest.fn().mockResolvedValue({ id: 'p1' }) };
        identity = {
            findIdByUsername: jest.fn().mockResolvedValue(null),
            createAccount: jest.fn().mockResolvedValue('kc-new'),
            updateAccount: jest.fn(),
            setTemporaryPassword: jest.fn(),
            logout: jest.fn(),
            deleteAccount: jest.fn().mockResolvedValue(undefined),
        };
        const auditLog = { record: jest.fn().mockResolvedValue(undefined) };
        service = new UserService(users, profiles as unknown as ProfileRepository, identity, auditLog);
    });

    it('crea la cuenta en Keycloak y luego en SGIT, normalizando el correo', async () => {
        await service.create(newUser, context);
        expect(identity.createAccount).toHaveBeenCalledWith(
            { username: 'luis', email: 'luis@example.org', fullName: 'Luis', enabled: true },
            'Segura#2026x',
        );
        expect(users.create).toHaveBeenCalledWith(expect.objectContaining({ keycloakId: 'kc-new', email: 'luis@example.org' }));
    });

    it('si SGIT falla, elimina la cuenta recién creada en Keycloak', async () => {
        users.create.mockRejectedValue(new Error('caída'));
        expect(await statusOf(service.create(newUser, context))).toBe(500);
        expect(identity.deleteAccount).toHaveBeenCalledWith('kc-new');
    });

    it('rechaza duplicados (409), contraseña ausente o débil (400) y perfil inexistente (404)', async () => {
        users.existsUsernameOrEmail.mockResolvedValueOnce(true);
        expect(await statusOf(service.create(newUser, context))).toBe(409);
        expect(await statusOf(service.create({ ...newUser, password: undefined }, context))).toBe(400);
        expect(await statusOf(service.create({ ...newUser, password: 'Luis#2026xyz' }, context))).toBe(400);
        profiles.findById.mockResolvedValueOnce(null);
        expect(await statusOf(service.create(newUser, context))).toBe(404);
        identity.findIdByUsername.mockResolvedValueOnce('kc-x');
        expect(await statusOf(service.create(newUser, context))).toBe(409);
        expect(identity.createAccount).not.toHaveBeenCalled();
    });

    it('desactivar replica el estado y cierra las sesiones en Keycloak', async () => {
        await service.update({ id: 'u1', active: false }, context);
        expect(identity.updateAccount).toHaveBeenCalledWith('kc1', { username: undefined, email: undefined, fullName: undefined, enabled: false });
        expect(identity.logout).toHaveBeenCalledWith('kc1');
        expect(users.update).toHaveBeenCalledWith('u1', { active: false });
    });

    it('un usuario sin cuenta en Keycloak se aprovisiona al fijarle contraseña', async () => {
        users.findById.mockResolvedValue({ ...user, keycloakId: null });
        await service.update({ id: 'u1', password: 'Segura#2026x' }, context);
        expect(identity.createAccount).toHaveBeenCalled();
        expect(users.update).toHaveBeenCalledWith('u1', { keycloakId: 'kc-new' });
    });

    it('usuario inexistente → 404', async () => {
        users.findById.mockResolvedValue(null);
        expect(await statusOf(service.update({ id: 'x' }, context))).toBe(404);
        expect(await statusOf(service.updateUnits({ userId: 'x', unitIds: [] }, context))).toBe(404);
    });

    it('reemplaza las unidades sin duplicados', async () => {
        await expect(service.updateUnits({ userId: 'u1', unitIds: ['a', 'a', 'b'] }, context)).resolves.toEqual({
            userId: 'u1',
            unitIds: ['a', 'b'],
        });
        expect(users.replaceUnits).toHaveBeenCalledWith('u1', ['a', 'b']);
    });
});
