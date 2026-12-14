import { Injectable, Logger } from '@nestjs/common';

import { AuditEvent } from '../../shared/interfaces/audit-event.interface';
import { AuditPattern, ClientProxyService } from '../proxy';

/** Publica eventos de auditoría (fire-and-forget) hacia ms-audit. */
@Injectable()
export class AuditEmitterService {
    constructor(private readonly clientProxy: ClientProxyService) {}

    record(event: AuditEvent): void {
        this.clientProxy
            .clientProxyAudit()
            .emit(AuditPattern.AUD_RECORD, { ...event, occurredAt: event.occurredAt ?? new Date().toISOString() })
            .subscribe({ error: (err) => Logger.warn({ message: 'No se pudo registrar el evento de auditoría', err: err?.message }, 'Audit') });
    }
}
