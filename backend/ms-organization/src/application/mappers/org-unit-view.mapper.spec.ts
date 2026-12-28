import { UnitType } from '../../domain/constants/unit-types';
import type { OrgUnit } from '../../domain/interfaces/org-unit.interface';
import { toOrgUnitView, toUnitAncestorView } from './org-unit-view.mapper';

const unit: OrgUnit = {
    id: 'u1',
    type: UnitType.OFICINA_TECNICA,
    officialCode: 'OT-1',
    name: 'OT',
    typologyId: null,
    parentId: 'p',
    parentName: 'DP',
    path: '/p/u1/',
    active: true,
    isDemo: false,
};

describe('org-unit-view.mapper', () => {
    it('marca la asignación según el alcance', () => {
        expect(toOrgUnitView(unit, null).assigned).toBe(true);
        expect(toOrgUnitView(unit, ['u1']).assigned).toBe(true);
        expect(toOrgUnitView(unit, ['otra']).assigned).toBe(false);
        expect(toOrgUnitView(unit, null)).not.toHaveProperty('path');
    });

    it('resume un ancestro', () =>
        expect(toUnitAncestorView(unit)).toEqual({ id: 'u1', type: UnitType.OFICINA_TECNICA, officialCode: 'OT-1', name: 'OT' }));
});
