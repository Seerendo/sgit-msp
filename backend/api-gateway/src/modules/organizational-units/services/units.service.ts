import { Injectable } from '@nestjs/common';

import type { RequestContext } from 'lib/context/request-context';

import { MsClientService } from '../../common/services/ms-client.service';
import { CreateUnitDto, SetContextConfigDto, UnitQueryDto, UpdateUnitDto } from '../dto/units.dto';

@Injectable()
export class UnitsService {
    constructor(private readonly ms: MsClientService) {}

    search(query: UnitQueryDto, requestContext: RequestContext) {
        return this.ms.send('ORGANIZATION', 'SEARCH_UNITS', query, requestContext);
    }
    find(id: string, requestContext: RequestContext) {
        return this.ms.send('ORGANIZATION', 'GET_UNIT', { id }, requestContext);
    }
    children(parentId: string | null, requestContext: RequestContext) {
        return this.ms.send('ORGANIZATION', 'LIST_UNIT_CHILDREN', { parentId }, requestContext);
    }
    create(dto: CreateUnitDto, requestContext: RequestContext) {
        return this.ms.send('ORGANIZATION', 'CREATE_UNIT', dto, requestContext);
    }
    update(id: string, dto: UpdateUnitDto, requestContext: RequestContext) {
        return this.ms.send('ORGANIZATION', 'UPDATE_UNIT', { id, ...dto }, requestContext);
    }
    contextConfig(requestContext: RequestContext) {
        return this.ms.send('ORGANIZATION', 'LIST_CONTEXT_CONFIGS', {}, requestContext);
    }
    setContextConfig(dto: SetContextConfigDto, requestContext: RequestContext) {
        return this.ms.send('ORGANIZATION', 'UPDATE_CONTEXT_CONFIG', dto, requestContext);
    }
    contextsForUnit(unitId: string, requestContext: RequestContext) {
        return this.ms.send('ORGANIZATION', 'LIST_UNIT_CONTEXTS', { unitId }, requestContext);
    }
}
