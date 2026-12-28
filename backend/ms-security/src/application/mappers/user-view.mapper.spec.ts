import type { User } from '../../domain/interfaces/user.interface';
import { toAuthUser, toUserDetailView, toUserView } from './user-view.mapper';

const user: User = {
    id: 'u1',
    username: 'ana',
    email: 'ana@example.org',
    fullName: 'Ana',
    keycloakId: null,
    profileId: 'p1',
    profile: { id: 'p1', code: 'REGISTRADOR', name: 'Registrador', permissions: ['INVENTORY:view'] },
    active: true,
    lastLoginAt: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    unitIds: ['x'],
};

describe('user-view.mapper', () => {
    it('no expone el id de Keycloak, solo si está vinculado', () => {
        const view = toUserView(user);
        expect(view).not.toHaveProperty('keycloakId');
        expect(view.identityLinked).toBe(false);
        expect(view.profile).toEqual({ id: 'p1', code: 'REGISTRADOR', name: 'Registrador' });
    });

    it('el detalle añade las unidades', () => expect(toUserDetailView(user).unitIds).toEqual(['x']));

    it('arma la identidad con perfil, permisos y unidades', () =>
        expect(toAuthUser(user)).toEqual({
            sub: 'u1',
            username: 'ana',
            fullName: 'Ana',
            profile: 'REGISTRADOR',
            permissions: ['INVENTORY:view'],
            unitIds: ['x'],
        }));
});
