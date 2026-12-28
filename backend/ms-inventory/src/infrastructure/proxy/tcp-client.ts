import { ClientProxyFactory, Transport } from '@nestjs/microservices';
import type { ClientProxy } from '@nestjs/microservices';
import type { ConfigService } from '@nestjs/config';
import { firstValueFrom, timeout, TimeoutError } from 'rxjs';
import type { ErrorMessageEntry } from 'lib/errors/error-message.enum';
import { RpcBaseException } from 'lib/errors/rpc-base-exception';
import { toRpcException } from 'lib/errors/rpc-error.helper';

const CONNECTION_ERRORS = new Set(['ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT', 'EHOSTUNREACH', 'ENOTFOUND', 'EAI_AGAIN', 'EPIPE']);
const DEFAULT_TIMEOUT_MS = '10000';

interface RemoteError {
    httpStatus?: number;
    message?: string | string[];
    cause?: { location: string; function?: string };
    data?: unknown;
    code?: string;
}

export interface TcpClientErrors {
    location: string;
    unavailable: ErrorMessageEntry;
    failure: ErrorMessageEntry;
}

/** Cliente TCP hacia otro microservicio con tiempo límite y propagación del requestId. */
export class TcpClient {
    readonly #client: ClientProxy;
    readonly #timeoutMs: number;

    constructor(
        config: ConfigService,
        prefix: string,
        private readonly errors: TcpClientErrors,
    ) {
        this.#client = ClientProxyFactory.create({
            transport: Transport.TCP,
            options: { host: config.getOrThrow<string>(`${prefix}_HOST`), port: parseInt(config.getOrThrow<string>(`${prefix}_PORT`), 10) },
        });
        this.#timeoutMs = parseInt(config.get<string>(`${prefix}_TIMEOUT_MS`, DEFAULT_TIMEOUT_MS), 10);
    }

    async close(): Promise<void> {
        await this.#client.close();
    }

    async send<T>(pattern: string, requestId: string, body: object, fn: string): Promise<T> {
        try {
            return await firstValueFrom(this.#client.send<T>(pattern, { requestId, body }).pipe(timeout(this.#timeoutMs)));
        } catch (error) {
            const remote = error as RemoteError;
            // Los errores de negocio del otro servicio llegan al gateway con su mismo código, mensaje y detalle
            if (remote?.httpStatus)
                throw new RpcBaseException(
                    Array.isArray(remote.message) ? remote.message.join('; ') : (remote.message ?? ''),
                    remote.httpStatus,
                    remote.cause,
                    remote.data,
                );
            if (error instanceof TimeoutError || CONNECTION_ERRORS.has(remote?.code ?? '')) {
                throw new RpcBaseException(this.errors.unavailable.MSG, this.errors.unavailable.CODE, {
                    location: this.errors.location,
                    function: fn,
                    error: remote?.code ?? (error as Error).message,
                });
            }
            throw toRpcException(error, this.errors.location, fn, this.errors.failure);
        }
    }
}
