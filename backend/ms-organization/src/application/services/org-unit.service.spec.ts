import { UnitType } from '../../domain/constants/unit-types';
import type { OrgUnit } from '../../domain/interfaces/org-unit.interface';
import type { OrgUnitRepository } from '../../domain/interfaces/org-unit.repository.interface';
import { RpcBaseException } from 'lib/errors/rpc-base-exception';
import { OrgUnitService } from './org-unit.service';

type MockOf<T> = { [K in keyof T]: jest.Mock };

const unit = (id: string, type: UnitType, path: string): OrgUnit => ({
    id,
    type,
    officialCode: id.toUpperCase(),
    name: id,
    typologyId: null,
    parentId: null,
    path,
    active: true,
    isDemo: false,
});
const msp = unit('msp', UnitType.MSP, '/msp/');
const dp = unit('dp', UnitType.DIRECCION_PROVINCIAL, '/msp/dp/');
const user = (profile: string, unitIds: string[]) => ({ sub: 's', username: 'u', fullName: 'U', profile, permissions: [], unitIds });
const statusOf = async (promise: Promise<unknown>): Promise<number | undefined> => {
    try {
        await promise;
        return undefined;
    } catch (error) {
        return error instanceof RpcBaseException ? (error.getError() as { httpStatus: number }).httpStatus : -1;
    }
};

describe('OrgUnitService', () => {
    let units: MockOf<OrgUnitRepository>;
    let service: OrgUnitService;

    beforeEach(() => {
        units = {
            findPage: jest.fn().mockResolvedValue([[dp], 1]),
            findById: jest.fn(),
            findByIds: jest.fn().mockResolvedValue([msp]),
            findActiveChildren: jest.fn(),
            findDescendantIds: jest.fn(),
            findByTypeAndCode: jest.fn().mockResolvedValue(null),
            create: jest.fn(),
            update: jest.fn(),
        };
        const auditLog = { record: jest.fn().mockResolvedValue(undefined) };
        service = new OrgUnitService(units, auditLog);
    });

    it('solo asignadas: filtra por las unidades del usuario y sin unidades no consulta', async () => {
        await service.search({ onlyAssigned: true, page: 1, size: 20 }, { requestId: 'r', user: user('REGISTRADOR', ['dp']) });
        expect(units.findPage).toHaveBeenCalledWith(expect.objectContaining({ unitScope: ['dp'] }), { page: 1, size: 20 });
        units.findPage.mockClear();
        await expect(
            service.search({ onlyAssigned: true, page: 1, size: 20 }, { requestId: 'r', user: user('REGISTRADOR', []) }),
        ).resolves.toMatchObject({ totalCount: 0 });
        expect(units.findPage).not.toHaveBeenCalled();
    });

    it('el detalle incluye los ancestros en orden', async () => {
        units.findById.mockResolvedValue(dp);
        await expect(service.find('dp', { requestId: 'r', user: user('ADMIN', []) })).resolves.toMatchObject({
            assigned: true,
            ancestors: [{ id: 'msp', type: UnitType.MSP }],
        });
    });

    it('crea bajo un padre válido', async () => {
        units.findById.mockResolvedValueOnce(msp).mockResolvedValue(dp);
        units.create.mockResolvedValue(dp);
        await service.create({ type: UnitType.DIRECCION_PROVINCIAL, officialCode: ' DP ', name: ' Dirección ', parentId: 'msp' }, { requestId: 'r' });
        expect(units.create).toHaveBeenCalledWith(expect.objectContaining({ officialCode: 'DP', name: 'Dirección', parentId: 'msp' }), '/msp/');
    });

    it('padre ausente o de tipo inválido → 400; inexistente → 404; código repetido → 409', async () => {
        expect(await statusOf(service.create({ type: UnitType.OFICINA_TECNICA, officialCode: 'X', name: 'X' }, { requestId: 'r' }))).toBe(400);
        units.findById.mockResolvedValue(msp);
        expect(
            await statusOf(service.create({ type: UnitType.OFICINA_TECNICA, officialCode: 'X', name: 'X', parentId: 'msp' }, { requestId: 'r' })),
        ).toBe(400);
        units.findById.mockResolvedValue(null);
        expect(
            await statusOf(service.create({ type: UnitType.OFICINA_TECNICA, officialCode: 'X', name: 'X', parentId: 'nope' }, { requestId: 'r' })),
        ).toBe(404);
        units.findByTypeAndCode.mockResolvedValue(msp);
        expect(await statusOf(service.create({ type: UnitType.MSP, officialCode: 'MSP', name: 'X' }, { requestId: 'r' }))).toBe(409);
    });

    it('fallas del adaptador → 500', async () => {
        units.findDescendantIds.mockRejectedValue(new Error('caída'));
        expect(await statusOf(service.descendantIds('x'))).toBe(500);
    });
});
