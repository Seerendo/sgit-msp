import { CatalogKind, CatalogRequestStatus } from '../../domain/constants/catalog-kinds';
import type { AuditLog } from '../../domain/interfaces/audit-log.interface';
import type { CatalogRequest } from '../../domain/interfaces/catalog.interface';
import type { CatalogRepository } from '../../domain/interfaces/catalog.repository.interface';
import type { CatalogRequestRepository } from '../../domain/interfaces/catalog-request.repository.interface';
import { RpcBaseException } from 'lib/errors/rpc-base-exception';
import { CatalogRequestService } from './catalog-request.service';
import type { CatalogService } from './catalog.service';

// Dobles de prueba como propiedades jest.Mock (no métodos), para poder verificarlos sin desligar `this`
type MockOf<T> = { [K in keyof T]: jest.Mock };

const request: CatalogRequest = {
    id: 'q1',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    rowVersion: 1,
    catalogCode: 'OWNER',
    proposedValue: 'GAD',
    parentItemId: null,
    reason: null,
    status: CatalogRequestStatus.PENDIENTE,
    requestedBy: 'u1',
    requestedByUsername: 'ana',
    resolvedBy: null,
    resolvedAt: null,
    resolution: null,
};
const context = { requestId: 'r1', user: { sub: 'admin', username: 'admin', fullName: 'Admin', profile: 'ADMIN', permissions: [], unitIds: [] } };
const statusOf = async (promise: Promise<unknown>): Promise<number | undefined> => {
    try {
        await promise;
        return undefined;
    } catch (error) {
        return error instanceof RpcBaseException ? (error.getError() as { httpStatus: number }).httpStatus : -1;
    }
};

describe('CatalogRequestService', () => {
    let requests: MockOf<CatalogRequestRepository>;
    let catalogs: MockOf<Pick<CatalogRepository, 'findCatalogByCode'>>;
    let catalogService: MockOf<Pick<CatalogService, 'createItem'>>;
    let service: CatalogRequestService;

    beforeEach(() => {
        requests = { findById: jest.fn(), findLatest: jest.fn(), save: jest.fn(), resolve: jest.fn() };
        catalogs = { findCatalogByCode: jest.fn() };
        catalogService = { createItem: jest.fn() };
        const auditLog = { record: jest.fn().mockResolvedValue(undefined) } as unknown as AuditLog;
        service = new CatalogRequestService(
            requests,
            catalogs as unknown as CatalogRepository,
            auditLog,
            catalogService as unknown as CatalogService,
        );
    });

    it('registra una solicitud; catálogo inexistente → 404', async () => {
        catalogs.findCatalogByCode.mockResolvedValue({
            id: 'c',
            code: 'OWNER',
            name: 'Propietario',
            kind: CatalogKind.INSTITUCIONAL,
            parentCatalogCode: null,
        });
        requests.save.mockResolvedValue(request);
        await expect(service.createRequest({ catalogCode: 'OWNER', proposedValue: ' GAD ' }, context)).resolves.toEqual(request);
        expect(requests.save).toHaveBeenCalledWith(expect.objectContaining({ proposedValue: 'GAD', requestedBy: 'admin' }));
        catalogs.findCatalogByCode.mockResolvedValue(null);
        expect(await statusOf(service.createRequest({ catalogCode: 'X', proposedValue: 'Y' }, context))).toBe(404);
    });

    it('lista las más recientes con tope', async () => {
        requests.findLatest.mockResolvedValue([request]);
        await expect(service.listRequests(undefined)).resolves.toEqual([request]);
        expect(requests.findLatest).toHaveBeenCalledWith(undefined, 200);
        requests.findLatest.mockRejectedValue(new Error('caída'));
        expect(await statusOf(service.listRequests(undefined))).toBe(500);
    });

    it('aprobar crea el valor; rechazar no', async () => {
        requests.findById.mockResolvedValue(request);
        requests.resolve.mockResolvedValue({ ...request, status: CatalogRequestStatus.APROBADA });
        catalogService.createItem.mockResolvedValue({ id: 'i', catalogCode: 'OWNER', name: 'GAD', parentItemId: null, active: true });
        await expect(service.resolveRequest({ id: 'q1', approve: true }, context)).resolves.toMatchObject({ item: { id: 'i' } });
        catalogService.createItem.mockClear();
        requests.resolve.mockResolvedValue({ ...request, status: CatalogRequestStatus.RECHAZADA });
        await expect(service.resolveRequest({ id: 'q1', approve: false }, context)).resolves.toMatchObject({ item: null });
        expect(catalogService.createItem).not.toHaveBeenCalled();
    });

    it('solicitud inexistente → 404; ya resuelta → 409', async () => {
        requests.findById.mockResolvedValue(null);
        expect(await statusOf(service.resolveRequest({ id: 'x', approve: true }, context))).toBe(404);
        requests.findById.mockResolvedValue({ ...request, status: CatalogRequestStatus.APROBADA });
        expect(await statusOf(service.resolveRequest({ id: 'q1', approve: true }, context))).toBe(409);
    });
});
