import type { User } from '../../domain/interfaces/user.interface';
import type { UserRepository } from '../../domain/interfaces/user.repository.interface';
import { RpcBaseException } from 'lib/errors/rpc-base-exception';
import { AuthService } from './auth.service';

type MockOf<T> = { [K in keyof T]: jest.Mock };

const user: User = {
    id: 'u1',
    username: 'ana',
    email: 'ana@example.org',
    fullName: 'Ana',
    keycloakId: 'kc1',
    profileId: 'p1',
    profile: { id: 'p1', code: 'CONSULTA', name: 'Consulta', permissions: ['REPORT:view'] },
    active: true,
    lastLoginAt: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    unitIds: ['x'],
};
const statusOf = async (promise: Promise<unknown>): Promise<number | undefined> => {
    try {
        await promise;
        return undefined;
    } catch (error) {
        return error instanceof RpcBaseException ? (error.getError() as { httpStatus: number }).httpStatus : -1;
    }
};

describe('AuthService', () => {
    let users: MockOf<Pick<UserRepository, 'findByKeycloakId' | 'findUnlinked' | 'linkIdentity' | 'findById' | 'touchLastLogin'>>;
    let service: AuthService;

    beforeEach(() => {
        users = { findByKeycloakId: jest.fn(), findUnlinked: jest.fn(), linkIdentity: jest.fn(), findById: jest.fn(), touchLastLogin: jest.fn() };
        const auditLog = { record: jest.fn().mockResolvedValue(undefined) };
        service = new AuthService(users as unknown as UserRepository, auditLog);
    });

    it('resuelve la identidad de un usuario vinculado', async () => {
        users.findByKeycloakId.mockResolvedValue(user);
        await expect(service.resolveIdentity({ sub: 'kc1', username: 'ana' }, 'r')).resolves.toMatchObject({
            sub: 'u1',
            profile: 'CONSULTA',
            unitIds: ['x'],
        });
    });

    it('vincula en el primer ingreso por usuario o correo', async () => {
        users.findByKeycloakId.mockResolvedValueOnce(null).mockResolvedValueOnce(user);
        users.findUnlinked.mockResolvedValue({ ...user, keycloakId: null });
        users.linkIdentity.mockResolvedValue(true);
        await expect(service.resolveIdentity({ sub: 'kc1', username: 'ana' }, 'r')).resolves.toMatchObject({ sub: 'u1' });
        expect(users.linkIdentity).toHaveBeenCalledWith('u1', 'kc1');
    });

    it('deniega por defecto: sin usuario SGIT o inactivo → 403', async () => {
        users.findByKeycloakId.mockResolvedValue(null);
        users.findUnlinked.mockResolvedValue(null);
        expect(await statusOf(service.resolveIdentity({ sub: 'x', username: 'x' }, 'r'))).toBe(403);
        users.findByKeycloakId.mockResolvedValue({ ...user, active: false });
        expect(await statusOf(service.resolveIdentity({ sub: 'kc1', username: 'ana' }, 'r'))).toBe(403);
    });

    it('el inicio de sesión registra el ingreso; sin usuario en la solicitud → 403', async () => {
        users.findById.mockResolvedValue(user);
        const actor = { sub: 'u1', username: 'ana', fullName: 'Ana', profile: 'CONSULTA', permissions: [], unitIds: [] };
        await expect(service.startSession({ requestId: 'r', user: actor })).resolves.toMatchObject({ email: 'ana@example.org' });
        expect(users.touchLastLogin).toHaveBeenCalledWith('u1');
        expect(await statusOf(service.me({ requestId: 'r' }))).toBe(403);
    });
});
