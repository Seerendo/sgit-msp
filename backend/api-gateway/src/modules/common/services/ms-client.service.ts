import { Injectable } from '@nestjs/common';
import { firstValueFrom, timeout } from 'rxjs';
import type { RequestContext } from 'lib/context/request-context';
import { ClientProxyService } from 'lib/proxy/client.proxy.service';
import type { MicroserviceName } from 'lib/proxy/client.proxy.service';
import { handleProxySendError } from 'lib/proxy/handle.proxy';

/** Envía mensajes a los microservicios con el sobre { requestId, body, user } y traduce sus errores a HTTP. */
@Injectable()
export class MsClientService {
    constructor(private readonly clientProxy: ClientProxyService) {}

    // timeoutMs: para operaciones costosas (importación, reportes); por defecto MS_<name>_TIMEOUT_MS
    async send<T = unknown>(service: MicroserviceName, pattern: string, body: object, context: RequestContext, timeoutMs?: number): Promise<T> {
        const message = { requestId: context.requestId, body, user: context.user };
        return firstValueFrom(
            this.clientProxy
                .forService(service)
                .send<T>(pattern, message)
                .pipe(timeout(timeoutMs ?? this.clientProxy.timeoutFor(service))),
        ).catch(handleProxySendError);
    }
}
