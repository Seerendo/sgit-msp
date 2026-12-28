import { InventoryContext } from '../../domain/constants/inventory-contexts';
import { InventoryVersionStatus } from '../../domain/constants/inventory-status';
import type { AuditLog } from '../../domain/interfaces/audit-log.interface';
import type { OrganizationDirectory } from '../../domain/interfaces/directory.interface';
import type { Inventory, InventoryVersion } from '../../domain/interfaces/inventory.interface';
import type { InventoryRepository, InventoryTransaction } from '../../domain/interfaces/inventory.repository.interface';
import { RpcBaseException } from 'lib/errors/rpc-base-exception';
import type { CatalogLookupService } from './catalog-lookup.service';
import { DraftService } from './draft.service';
import { InventoryService } from './inventory.service';
import type { ProgressService } from './progress.service';
import { ReviewService } from './review.service';

// Dobles de prueba como propiedades jest.Mock (no métodos), para poder verificarlos sin desligar `this`
type MockOf<T> = { [K in keyof T]: jest.Mock };

const UNIT = 'unit-1';
const context = (sub = 'u1', unitIds = [UNIT]) => ({
    requestId: 'r1',
    user: { sub, username: sub, fullName: sub, profile: 'REGISTRADOR', permissions: [], unitIds },
});
const inventory: Inventory = { id: 'inv-1', unitId: UNIT, currentVersionId: 'v-1', draftVersionId: null, lastNumber: 1 };
const version = (changes: Partial<InventoryVersion> = {}): InventoryVersion => ({
    id: 'v-2',
    inventoryId: 'inv-1',
    unitId: UNIT,
    number: 2,
    status: InventoryVersionStatus.EN_EDICION,
    basedOnVersionId: 'v-1',
    enabledContexts: [],
    progress: 0,
    rowVersion: 3,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    createdBy: 'u1',
    createdByUsername: 'u1',
    submittedAt: null,
    submittedBy: 'u1',
    submittedByUsername: 'u1',
    reviewedAt: null,
    reviewedBy: null,
    reviewedByUsername: null,
    ...changes,
});

const errorOf = async (promise: Promise<unknown>): Promise<{ httpStatus: number; message: string; data?: unknown } | undefined> => {
    try {
        await promise;
        return undefined;
    } catch (error) {
        if (!(error instanceof RpcBaseException)) throw error;
        return error.getError() as { httpStatus: number; message: string; data?: unknown };
    }
};

describe('servicios de inventario', () => {
    let transaction: MockOf<InventoryTransaction>;
    let repository: MockOf<InventoryRepository>;
    let auditLog: MockOf<AuditLog>;
    let organization: MockOf<OrganizationDirectory>;
    let drafts: DraftService;

    beforeEach(() => {
        transaction = {
            findOrCreateInventory: jest.fn().mockResolvedValue(inventory),
            lockInventory: jest.fn().mockResolvedValue(inventory),
            updateInventory: jest.fn(),
            lockVersion: jest.fn(),
            getVersion: jest.fn().mockResolvedValue(version()),
            createVersion: jest.fn().mockResolvedValue(version()),
            updateVersion: jest.fn(),
            copyVersionContent: jest.fn(),
            findEquipmentByCodes: jest.fn().mockResolvedValue([]),
            createObservations: jest.fn(),
        } as unknown as MockOf<InventoryTransaction>;
        repository = {
            transaction: jest.fn((work: (tx: InventoryTransaction) => Promise<unknown>) => work(transaction as unknown as InventoryTransaction)),
            findOrCreateInventory: jest.fn().mockResolvedValue(inventory),
            findVersion: jest.fn(),
        } as unknown as MockOf<InventoryRepository>;
        auditLog = { record: jest.fn().mockResolvedValue(undefined) };
        organization = {
            findEnabledContexts: jest.fn().mockResolvedValue([InventoryContext.SERVIDORES]),
            findUnitsByIds: jest.fn(),
            findDescendantIds: jest.fn(),
        };
        drafts = new DraftService(repository, auditLog);
    });

    describe('DraftService', () => {
        it('abre el borrador copiando la versión aprobada vigente (RN-01)', async () => {
            await drafts.open(transaction, UNIT, context().user, 'r1');
            expect(transaction.createVersion).toHaveBeenCalledWith(expect.objectContaining({ number: 2, basedOnVersionId: 'v-1' }));
            expect(transaction.copyVersionContent).toHaveBeenCalledWith('v-1', 'v-2');
            expect(transaction.updateInventory).toHaveBeenCalledWith('inv-1', { draftVersionId: 'v-2', lastNumber: 2 });
        });

        it('rechaza una edición sobre un rowVersion desactualizado con 409 y el actual (RN-14)', async () => {
            transaction.findOrCreateInventory.mockResolvedValue({ ...inventory, draftVersionId: 'v-2' });
            transaction.lockVersion.mockResolvedValue(version());
            const error = await errorOf(drafts.lockEditable(transaction, UNIT, 2));
            expect(error).toMatchObject({ httpStatus: 409, data: { currentRowVersion: 3 } });
        });

        it('no permite editar una versión pendiente de revisión', async () => {
            transaction.findOrCreateInventory.mockResolvedValue({ ...inventory, draftVersionId: 'v-2' });
            transaction.lockVersion.mockResolvedValue(version({ status: InventoryVersionStatus.PENDIENTE_REVISION }));
            expect((await errorOf(drafts.lockEditable(transaction as unknown as InventoryTransaction, UNIT, undefined)))?.httpStatus).toBe(409);
        });

        it('touch devuelve el rowVersion incrementado', async () => {
            expect(await drafts.touch(transaction as unknown as InventoryTransaction, version())).toBe(4);
            expect(transaction.updateVersion).toHaveBeenCalledWith('v-2', { status: InventoryVersionStatus.EN_EDICION });
        });
    });

    describe('InventoryService', () => {
        let service: InventoryService;
        let catalogLookup: MockOf<Pick<CatalogLookupService, 'validAttributes'>>;

        beforeEach(() => {
            catalogLookup = { validAttributes: jest.fn((_definition, attributes: unknown) => Promise.resolve(attributes)) };
            service = new InventoryService(
                repository,
                organization,
                auditLog,
                drafts,
                {} as ProgressService,
                catalogLookup as unknown as CatalogLookupService,
            );
        });

        it('deniega unidades no asignadas (403)', async () => {
            const error = await errorOf(service.summary('otra', context()));
            expect(error?.httpStatus).toBe(403);
        });

        it('rechaza códigos repetidos dentro del lote agrupado (RN-09)', async () => {
            const error = await errorOf(
                service.createGrouped(
                    { unitId: UNIT, context: InventoryContext.SERVIDORES, common: {}, items: [{ code: 'A' }, { code: 'A' }] },
                    context(),
                ),
            );
            expect(error).toMatchObject({ httpStatus: 409, data: { codes: ['A'] } });
        });

        it('rechaza un contexto no habilitado para la unidad (422)', async () => {
            const error = await errorOf(
                service.createGrouped({ unitId: UNIT, context: InventoryContext.FIREWALL, common: {}, items: [{ code: 'A' }] }, context()),
            );
            expect(error?.httpStatus).toBe(422);
        });
    });

    describe('ReviewService', () => {
        let service: ReviewService;

        beforeEach(() => {
            service = new ReviewService(repository, organization, auditLog);
        });

        it('impide aprobar el propio inventario', async () => {
            transaction.lockVersion.mockResolvedValue(version({ status: InventoryVersionStatus.PENDIENTE_REVISION }));
            expect((await errorOf(service.approve('v-2', context('u1'))))?.httpStatus).toBe(403);
        });

        it('aprueba: la versión anterior pasa a histórica y la nueva es la vigente (RN-04)', async () => {
            transaction.lockVersion.mockResolvedValue(version({ status: InventoryVersionStatus.PENDIENTE_REVISION }));
            await service.approve('v-2', context('revisor'));
            expect(transaction.updateVersion).toHaveBeenCalledWith('v-1', { status: InventoryVersionStatus.HISTORICO });
            expect(transaction.updateVersion).toHaveBeenCalledWith('v-2', expect.objectContaining({ status: InventoryVersionStatus.APROBADO }));
            expect(transaction.updateInventory).toHaveBeenCalledWith('inv-1', { currentVersionId: 'v-2', draftVersionId: null });
        });

        it('exige al menos una observación para devolver', async () => {
            expect((await errorOf(service.return({ versionId: 'v-2', observations: [{ observation: '  ' }] }, context('revisor'))))?.httpStatus).toBe(
                400,
            );
        });
    });
});
