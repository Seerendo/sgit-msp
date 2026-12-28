import { scopedUnitIds } from './unit-scopes';

describe('scopedUnitIds', () => {
    it('sin perfil no ve ninguna unidad', () => expect(scopedUnitIds(undefined, ['u1'])).toEqual([]));
    it('el administrador no tiene restricción', () => expect(scopedUnitIds('ADMIN', [])).toBeNull());
    it('el resto ve solo sus unidades', () => expect(scopedUnitIds('SUPERVISOR', ['u1', 'u2'])).toEqual(['u1', 'u2']));
    it('sin unidades asignadas no ve ninguna', () => expect(scopedUnitIds('CONSULTA', undefined)).toEqual([]));
});
