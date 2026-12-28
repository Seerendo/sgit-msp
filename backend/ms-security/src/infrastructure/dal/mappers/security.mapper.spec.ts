import type { ORMProfile } from '../entities/profile.entity';
import type { ORMUser } from '../entities/user.entity';
import { toProfile, toUser } from './security.mapper';

const date = new Date('2026-01-01T00:00:00.000Z');
const profile = {
    id: 'p1',
    code: 'ADMIN',
    name: 'Administrador',
    description: null,
    active: true,
    permissions: [{ permission: 'B:view' }, { permission: 'A:view' }],
} as ORMProfile;

describe('security.mapper', () => {
    it('ordena los permisos del perfil', () => expect(toProfile(profile).permissions).toEqual(['A:view', 'B:view']));

    it('convierte fechas a ISO y tolera relaciones sin cargar', () => {
        const user = toUser({
            id: 'u1',
            username: 'ana',
            email: 'a@example.org',
            fullName: 'Ana',
            keycloakId: null,
            profileId: 'p1',
            active: true,
            lastLoginAt: null,
            createdAt: date,
        } as ORMUser);
        expect(user).toMatchObject({ profile: null, unitIds: [], lastLoginAt: null, createdAt: '2026-01-01T00:00:00.000Z' });
    });
});
