import { Injectable } from '@nestjs/common';

import { InventoryPattern } from 'lib/modules/proxy';
import { AuthUser } from 'lib/shared';

import { MsClientService } from '../../common/services/ms-client.service';
import { PendingQueryDto, ReturnInventoryDto } from '../dto/reviews.dto';

@Injectable()
export class ReviewsService {
    constructor(private readonly ms: MsClientService) {}

    pending(query: PendingQueryDto, user: AuthUser) {
        return this.ms.send(this.ms.inventory, InventoryPattern.REV_PENDING_LIST, query, user);
    }
    approve(versionId: string, user: AuthUser) {
        return this.ms.send(this.ms.inventory, InventoryPattern.REV_APPROVE, { versionId }, user);
    }
    return(versionId: string, dto: ReturnInventoryDto, user: AuthUser) {
        return this.ms.send(this.ms.inventory, InventoryPattern.REV_RETURN, { versionId, observations: dto.observations }, user);
    }
}
