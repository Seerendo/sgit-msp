import type { AuditEventRepository } from '../../domain/interfaces/audit-event.repository.interface';
import { RpcBaseException } from 'lib/errors/rpc-base-exception';
import { AuditEventService } from './audit-event.service';

// Dobles de prueba como propiedades jest.Mock (no métodos), para poder verificarlos sin desligar `this`
type MockOf<T> = { [K in keyof T]: jest.Mock };

const user = (profile: string, unitIds: string[] = []) => ({ sub: 'u', username: 'ana', fullName: 'Ana', profile, permissions: [], unitIds });
const statusOf = async (promise: Promise<unknown>): Promise<number | undefined> => {
    try {
        await promise;
        return undefined;
    } catch (error) {
        return error instanceof RpcBaseException ? (error.getError() as { httpStatus: number }).httpStatus : -1;
    }
};

describe('AuditEventService', () => {
    let repository: MockOf<AuditEventRepository>;
    let service: AuditEventService;

    beforeEach(() => {
        repository = { save: jest.fn(), findPage: jest.fn(), findActions: jest.fn() };
        service = new AuditEventService(repository);
    });

    it('registra el evento sin secretos y con valores por defecto', async () => {
        await service.record({ action: 'A', entity: 'E', source: 's', before: { password: 'x', a: 1 } });
        expect(repository.save).toHaveBeenCalledWith(expect.objectContaining({ actorId: null, before: { a: 1 }, after: null, source: 's' }));
        repository.save.mockRejectedValue(new Error('caída'));
        expect(await statusOf(service.record({ action: 'A', entity: 'E', source: 's' }))).toBe(500);
    });

    it('el administrador consulta sin restricción de unidades', async () => {
        repository.findPage.mockResolvedValue([[], 0]);
        await service.search({}, { page: 1, size: 20 }, user('ADMIN'));
        expect(repository.findPage).toHaveBeenCalledWith({ unitScope: null }, { page: 1, size: 20 });
    });

    it('un usuario sin unidades recibe una página vacía sin consultar', async () => {
        await expect(service.search({}, { page: 1, size: 20 }, user('CONSULTA'))).resolves.toMatchObject({ items: [], totalCount: 0 });
        expect(repository.findPage).not.toHaveBeenCalled();
    });

    it('rango de fechas invertido → 400', async () => {
        expect(await statusOf(service.search({ from: '2026-02-01', to: '2026-01-01' }, { page: 1, size: 20 }, user('ADMIN')))).toBe(400);
    });

    it('lista las acciones y traduce fallas a 500', async () => {
        repository.findActions.mockResolvedValue(['A']);
        await expect(service.actions()).resolves.toEqual(['A']);
        repository.findActions.mockRejectedValue(new Error('caída'));
        expect(await statusOf(service.actions())).toBe(500);
    });
});
