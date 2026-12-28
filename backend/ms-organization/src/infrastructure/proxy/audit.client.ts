import { Injectable, Logger } from '@nestjs/common';
import type { OnApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ClientProxyFactory, Transport } from '@nestjs/microservices';
import type { ClientProxy } from '@nestjs/microservices';
import { firstValueFrom, timeout } from 'rxjs';
import type { AuditEntry, AuditLog } from '../../domain/interfaces/audit-log.interface';
import type { PayloadDto } from 'lib/dto/payload.dto';

// Nombre con el que este microservicio firma sus eventos de auditoría
const SOURCE = 'ms-organization';

/** Adaptador del puerto AuditLog: emite el evento CREATE_AUDIT_EVENT a ms-audit sin esperar respuesta. */
@Injectable()
export class AuditClient implements AuditLog, OnApplicationShutdown {
    readonly #logger = new Logger(AuditClient.name);
    readonly #client: ClientProxy;
    readonly #timeoutMs: number;

    constructor(config: ConfigService) {
        this.#client = ClientProxyFactory.create({
            transport: Transport.TCP,
            options: { host: config.getOrThrow<string>('MS_AUDIT_HOST'), port: parseInt(config.getOrThrow<string>('MS_AUDIT_PORT'), 10) },
        });
        this.#timeoutMs = parseInt(config.get<string>('MS_AUDIT_TIMEOUT_MS', '10000'), 10);
    }

    async onApplicationShutdown(): Promise<void> {
        await this.#client.close();
    }

    async record(requestId: string, entry: AuditEntry): Promise<void> {
        const payload: PayloadDto<AuditEntry & { source: string; occurredAt: string }> = {
            requestId,
            body: { ...entry, source: SOURCE, occurredAt: new Date().toISOString() },
        };
        try {
            await firstValueFrom(this.#client.emit('CREATE_AUDIT_EVENT', payload).pipe(timeout(this.#timeoutMs)), { defaultValue: undefined });
        } catch (error) {
            // La operación de negocio ya se completó: una falla de auditoría se registra y no se propaga al cliente
            this.#logger.warn(
                { requestId, action: entry.action, error: error instanceof Error ? error.message : String(error) },
                'No se pudo registrar el evento de auditoría',
            );
        }
    }
}
