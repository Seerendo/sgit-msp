import { HttpException } from '@nestjs/common';
import { of, throwError } from 'rxjs';
import type { ClientProxyService } from 'lib/proxy/client.proxy.service';
import { maskUrl } from 'lib/logging/mask';
import { MsClientService } from './ms-client.service';

const statusAndBody = async (promise: Promise<unknown>): Promise<{ status: number; body: unknown }> => {
    try {
        await promise;
        throw new Error('se esperaba un error');
    } catch (error) {
        if (!(error instanceof HttpException)) throw error;
        return { status: error.getStatus(), body: error.getResponse() };
    }
};

describe('MsClientService', () => {
    const client = { send: jest.fn() };
    const proxy = { forService: jest.fn(() => client), timeoutFor: jest.fn(() => 1000) };
    const service = new MsClientService(proxy as unknown as ClientProxyService);
    const user = { sub: 'u1', username: 'ana', fullName: 'Ana', profile: 'ADMIN', permissions: [], unitIds: [] } as never;

    beforeEach(() => jest.clearAllMocks());

    it('envía el sobre { requestId, body, user } al microservicio', async () => {
        client.send.mockReturnValue(of({ ok: true }));
        await expect(service.send('INVENTORY', 'LIST_TRANSFERS', { page: 1 }, { requestId: 'r1', user })).resolves.toEqual({ ok: true });
        expect(proxy.forService).toHaveBeenCalledWith('INVENTORY');
        expect(client.send).toHaveBeenCalledWith('LIST_TRANSFERS', { requestId: 'r1', body: { page: 1 }, user });
    });

    it('conserva data de un 4xx del microservicio (p. ej. rowVersion vigente)', async () => {
        client.send.mockReturnValue(
            throwError(() => ({ message: 'Conflicto', httpStatus: 409, cause: { location: 'X' }, data: { currentRowVersion: 4 } })),
        );
        expect(await statusAndBody(service.send('INVENTORY', 'UPDATE_LAN', {}, { requestId: 'r1' }))).toEqual({
            status: 409,
            body: { message: 'Conflicto', data: { currentRowVersion: 4 } },
        });
    });

    it('no expone data de un 5xx y traduce la falta de conexión a 503', async () => {
        client.send.mockReturnValue(throwError(() => ({ message: 'Error', httpStatus: 500, data: { secreto: true } })));
        expect((await statusAndBody(service.send('CATALOG', 'LIST_CATALOGS', {}, { requestId: 'r1' }))).body).toEqual({
            message: 'Error',
            data: undefined,
        });
        client.send.mockReturnValue(throwError(() => Object.assign(new Error('connect'), { code: 'ECONNREFUSED' })));
        expect((await statusAndBody(service.send('CATALOG', 'LIST_CATALOGS', {}, { requestId: 'r1' }))).status).toBe(503);
    });
});

describe('maskUrl', () => {
    it('oculta parámetros sensibles del query string', () => {
        expect(maskUrl('/sgit/api/users?search=ana&page=2')).toBe('/sgit/api/users?search=***&page=2');
        expect(maskUrl('/sgit/api/health')).toBe('/sgit/api/health');
    });
});
