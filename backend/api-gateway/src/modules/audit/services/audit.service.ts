import { Injectable } from '@nestjs/common';

import { AuditPattern } from 'lib/modules/proxy';
import { AuthUser } from 'lib/shared';

import { MsClientService } from '../../common/services/ms-client.service';
import { AuditQueryDto } from '../dto/audit.dto';

@Injectable()
export class AuditService {
    constructor(private readonly ms: MsClientService) {}

    search(query: AuditQueryDto, user: AuthUser) {
        return this.ms.send(this.ms.audit, AuditPattern.AUD_SEARCH, query, user);
    }
    actions(user: AuthUser) {
        return this.ms.send(this.ms.audit, AuditPattern.AUD_ACTIONS, {}, user);
    }
}
