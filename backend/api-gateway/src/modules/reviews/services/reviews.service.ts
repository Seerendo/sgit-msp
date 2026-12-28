import { Injectable } from '@nestjs/common';

import type { RequestContext } from 'lib/context/request-context';

import { MsClientService } from '../../common/services/ms-client.service';
import { PendingQueryDto, ReturnInventoryDto } from '../dto/reviews.dto';

@Injectable()
export class ReviewsService {
    constructor(private readonly ms: MsClientService) {}

    pending(query: PendingQueryDto, requestContext: RequestContext) {
        // El listado no filtra por texto: search (de PaginationDto) no se envía al microservicio
        const { search: _search, ...filters } = query;
        return this.ms.send('INVENTORY', 'LIST_PENDING_REVIEWS', filters, requestContext);
    }
    approve(versionId: string, requestContext: RequestContext) {
        return this.ms.send('INVENTORY', 'CREATE_APPROVAL', { versionId }, requestContext);
    }
    return(versionId: string, dto: ReturnInventoryDto, requestContext: RequestContext) {
        return this.ms.send('INVENTORY', 'CREATE_REVIEW_RETURN', { versionId, observations: dto.observations }, requestContext);
    }
}
