import { CatalogKind } from '../../domain/constants/catalog-kinds';
import type { AuditLog } from '../../domain/interfaces/audit-log.interface';
import type { Catalog, CatalogItem } from '../../domain/interfaces/catalog.interface';
import type { CatalogRepository } from '../../domain/interfaces/catalog.repository.interface';
import { RpcBaseException } from 'lib/errors/rpc-base-exception';
import { CatalogService } from './catalog.service';

// Dobles de prueba como propiedades jest.Mock (no métodos), para poder verificarlos sin desligar `this`
type MockOf<T> = { [K in keyof T]: jest.Mock };

const brand: Catalog = { id: 'c-brand', code: 'BRAND', name: 'Marca', kind: CatalogKind.TECNOLOGICO, parentCatalogCode: null };
const model: Catalog = { id: 'c-model', code: 'MODEL', name: 'Modelo', kind: CatalogKind.TECNOLOGICO, parentCatalogCode: 'BRAND' };
const owner: Catalog = { id: 'c-owner', code: 'OWNER', name: 'Propietario', kind: CatalogKind.INSTITUCIONAL, parentCatalogCode: null };
const dell: CatalogItem = {
    id: 'i-dell',
    catalogId: 'c-brand',
    catalogCode: 'BRAND',
    name: 'Dell',
    normalizedName: 'dell',
    parentItemId: null,
    active: true,
};
const context = (profile = 'REGISTRADOR') => ({
    requestId: 'r1',
    user: { sub: 'u1', username: 'ana', fullName: 'Ana', profile, permissions: [], unitIds: [] },
});

const statusOf = async (promise: Promise<unknown>): Promise<number | undefined> => {
    try {
        await promise;
        return undefined;
    } catch (error) {
        return error instanceof RpcBaseException ? (error.getError() as { httpStatus: number }).httpStatus : -1;
    }
};

describe('CatalogService', () => {
    let repository: MockOf<CatalogRepository>;
    let auditLog: MockOf<AuditLog>;
    let service: CatalogService;

    beforeEach(() => {
        repository = {
            findCatalogs: jest.fn(),
            findCatalogByCode: jest.fn(),
            saveCatalog: jest.fn(),
            findItems: jest.fn(),
            findItemById: jest.fn(),
            findItemsByIds: jest.fn(),
            existsItem: jest.fn(),
            saveItem: jest.fn(),
            updateItem: jest.fn(),
        };
        auditLog = { record: jest.fn().mockResolvedValue(undefined) };
        service = new CatalogService(repository, auditLog);
    });

    it('lista catálogos y traduce fallas del adaptador a 500', async () => {
        repository.findCatalogs.mockResolvedValue([brand]);
        await expect(service.listCatalogs()).resolves.toEqual([brand]);
        repository.findCatalogs.mockRejectedValue(new Error('caída'));
        expect(await statusOf(service.listCatalogs())).toBe(500);
    });

    it('lista valores normalizando la búsqueda; catálogo inexistente → 404', async () => {
        repository.findCatalogByCode.mockResolvedValue(brand);
        repository.findItems.mockResolvedValue([dell]);
        await expect(service.listItems({ catalogCode: 'BRAND', search: ' DÉLL ' })).resolves.toEqual([
            { id: 'i-dell', catalogCode: 'BRAND', name: 'Dell', parentItemId: null, active: true },
        ]);
        expect(repository.findItems).toHaveBeenCalledWith({
            catalogId: 'c-brand',
            parentItemId: undefined,
            normalizedSearch: 'dell',
            includeInactive: false,
        });
        repository.findCatalogByCode.mockResolvedValue(null);
        expect(await statusOf(service.listItems({ catalogCode: 'X' }))).toBe(404);
    });

    it('valores por id: sin ids no consulta', async () => {
        await expect(service.listItemsByIds([])).resolves.toEqual([]);
        expect(repository.findItemsByIds).not.toHaveBeenCalled();
        repository.findItemsByIds.mockResolvedValue([dell]);
        await expect(service.listItemsByIds(['i-dell', 'i-dell'])).resolves.toHaveLength(1);
        expect(repository.findItemsByIds).toHaveBeenCalledWith(['i-dell']);
    });

    it('crea un valor y lo audita', async () => {
        repository.findCatalogByCode.mockResolvedValue(brand);
        repository.existsItem.mockResolvedValue(false);
        repository.saveItem.mockResolvedValue(dell);
        await expect(service.createItem({ catalogCode: 'BRAND', name: ' Dell ' }, context())).resolves.toMatchObject({ id: 'i-dell' });
        expect(repository.saveItem).toHaveBeenCalledWith(expect.objectContaining({ name: 'Dell', normalizedName: 'dell', createdBy: 'u1' }));
        expect(auditLog.record).toHaveBeenCalledWith('r1', expect.objectContaining({ action: 'CATALOG_ITEM_CREATED', entityId: 'i-dell' }));
    });

    it('rechaza duplicados (409), catálogos institucionales sin ser administrador (403) y padres inválidos (400)', async () => {
        repository.findCatalogByCode.mockResolvedValue(brand);
        repository.existsItem.mockResolvedValue(true);
        expect(await statusOf(service.createItem({ catalogCode: 'BRAND', name: 'Dell' }, context()))).toBe(409);
        repository.findCatalogByCode.mockResolvedValue(owner);
        expect(await statusOf(service.createItem({ catalogCode: 'OWNER', name: 'X' }, context()))).toBe(403);
        repository.findCatalogByCode.mockResolvedValue(model);
        expect(await statusOf(service.createItem({ catalogCode: 'MODEL', name: 'X' }, context()))).toBe(400);
        repository.findItemById.mockResolvedValue({ ...dell, catalogCode: 'CPU' });
        expect(await statusOf(service.createItem({ catalogCode: 'MODEL', name: 'X', parentItemId: 'i-dell' }, context()))).toBe(400);
    });

    it('actualiza un valor: renombra con control de duplicidad; inexistente → 404', async () => {
        repository.findItemById.mockResolvedValue(dell);
        repository.findCatalogByCode.mockResolvedValue(brand);
        repository.existsItem.mockResolvedValue(false);
        repository.updateItem.mockResolvedValue({ ...dell, name: 'DELL Inc', normalizedName: 'dell inc', active: false });
        await expect(service.updateItem({ id: 'i-dell', name: 'DELL Inc', active: false }, context())).resolves.toMatchObject({ name: 'DELL Inc' });
        expect(repository.updateItem).toHaveBeenCalledWith('i-dell', { name: 'DELL Inc', normalizedName: 'dell inc', active: false });
        repository.existsItem.mockResolvedValue(true);
        expect(await statusOf(service.updateItem({ id: 'i-dell', name: 'Otro' }, context()))).toBe(409);
        repository.findItemById.mockResolvedValue(null);
        expect(await statusOf(service.updateItem({ id: 'x' }, context()))).toBe(404);
    });
});
