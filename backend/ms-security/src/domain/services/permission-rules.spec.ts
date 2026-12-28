import { DEFAULT_PROFILE_PERMISSIONS } from '../constants/permissions';
import { ProfileCode } from '../constants/profiles';
import { unknownPermissions } from './permission-rules';

describe('permission-rules', () => {
    it('detecta permisos fuera del catálogo', () => expect(unknownPermissions(['INVENTORY:view', 'INVENTORY:fly'])).toEqual(['INVENTORY:fly']));

    it('la matriz por defecto solo usa permisos del catálogo', () => {
        for (const code of Object.values(ProfileCode)) expect(unknownPermissions(DEFAULT_PROFILE_PERMISSIONS[code])).toEqual([]);
    });

    it('el administrador no aprueba revisiones por defecto', () =>
        expect(DEFAULT_PROFILE_PERMISSIONS[ProfileCode.ADMIN]).not.toContain('REVIEW:approve'));
});
