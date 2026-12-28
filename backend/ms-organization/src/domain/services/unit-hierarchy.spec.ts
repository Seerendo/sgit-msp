import { UnitType } from '../constants/unit-types';
import type { OrgUnit } from '../interfaces/org-unit.interface';
import { ancestorIds, childPath, isAllowedParent, requiresParent } from './unit-hierarchy';

const unit = (type: UnitType): OrgUnit => ({
    id: 'p',
    type,
    officialCode: 'X',
    name: 'X',
    typologyId: null,
    parentId: null,
    path: '/p/',
    active: true,
    isDemo: false,
});

describe('unit-hierarchy', () => {
    it('el MSP no requiere padre; el resto sí', () => {
        expect(requiresParent(UnitType.MSP)).toBe(false);
        expect(requiresParent(UnitType.OFICINA_TECNICA)).toBe(true);
    });

    it('valida el tipo de padre según la jerarquía oficial', () => {
        expect(isAllowedParent(UnitType.MSP, null)).toBe(true);
        expect(isAllowedParent(UnitType.MSP, unit(UnitType.MSP))).toBe(false);
        expect(isAllowedParent(UnitType.OFICINA_TECNICA, unit(UnitType.DIRECCION_PROVINCIAL))).toBe(true);
        expect(isAllowedParent(UnitType.OFICINA_TECNICA, unit(UnitType.MSP))).toBe(false);
        expect(isAllowedParent(UnitType.ESTABLECIMIENTO_SALUD, null)).toBe(false);
    });

    it('obtiene los ancestros en orden desde la ruta', () => expect(ancestorIds({ id: 'c', path: '/a/b/c/' })).toEqual(['a', 'b']));

    it('arma la ruta de una unidad nueva', () => {
        expect(childPath(null, 'a')).toBe('/a/');
        expect(childPath('/a/', 'b')).toBe('/a/b/');
    });
});
