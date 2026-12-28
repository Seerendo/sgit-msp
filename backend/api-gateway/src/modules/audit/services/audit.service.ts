import { Injectable } from '@nestjs/common';

import type { RequestContext } from 'lib/context/request-context';

import { MsClientService } from '../../common/services/ms-client.service';
import { AuditQueryDto } from '../dto/audit.dto';

@Injectable()
export class AuditService {
    constructor(private readonly ms: MsClientService) {}

    search(query: AuditQueryDto, requestContext: RequestContext) {
        return this.ms.send('AUDIT', 'SEARCH_AUDIT_EVENTS', query, requestContext);
    }
    actions(requestContext: RequestContext) {
        return this.ms.send('AUDIT', 'LIST_AUDIT_ACTIONS', {}, requestContext);
    }
}
