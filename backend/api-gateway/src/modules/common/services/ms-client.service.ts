import { Injectable } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { firstValueFrom, timeout } from 'rxjs';

import { ClientProxyService } from 'lib/modules/proxy';
import { AuthUser, handleProxySendError } from 'lib/shared';

const DEFAULT_TIMEOUT_MS = 30000;

/** Envía mensajes a los microservicios con el sobre estándar { data, user } y traduce errores RPC. */
@Injectable()
export class MsClientService {
    constructor(private readonly proxies: ClientProxyService) {}

    get security() {
        return this.proxies.clientProxySecurity();
    }
    get organization() {
        return this.proxies.clientProxyOrganization();
    }
    get catalog() {
        return this.proxies.clientProxyCatalog();
    }
    get inventory() {
        return this.proxies.clientProxyInventory();
    }
    get audit() {
        return this.proxies.clientProxyAudit();
    }

    send<T = any>(client: ClientProxy, pattern: string, data?: any, user?: AuthUser, ms = DEFAULT_TIMEOUT_MS): Promise<T> {
        return firstValueFrom(client.send<T>(pattern, { data, user }).pipe(timeout(ms))).catch(handleProxySendError);
    }
}
