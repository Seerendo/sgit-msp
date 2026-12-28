import { Injectable } from '@nestjs/common';

import type { RequestContext } from 'lib/context/request-context';

import { MsClientService } from '../../common/services/ms-client.service';
import { CreateCatalogRequestDto, CreateItemDto, ItemQueryDto, RequestQueryDto, ResolveRequestDto, UpdateItemDto } from '../dto/catalogs.dto';

@Injectable()
export class CatalogsService {
    constructor(private readonly ms: MsClientService) {}

    catalogs(requestContext: RequestContext) {
        return this.ms.send('CATALOG', 'LIST_CATALOGS', {}, requestContext);
    }
    items(catalogCode: string, query: ItemQueryDto, requestContext: RequestContext) {
        return this.ms.send('CATALOG', 'LIST_CATALOG_ITEMS', { catalogCode, ...query }, requestContext);
    }
    createItem(catalogCode: string, dto: CreateItemDto, requestContext: RequestContext) {
        return this.ms.send('CATALOG', 'CREATE_CATALOG_ITEM', { catalogCode, ...dto }, requestContext);
    }
    updateItem(id: string, dto: UpdateItemDto, requestContext: RequestContext) {
        return this.ms.send('CATALOG', 'UPDATE_CATALOG_ITEM', { id, ...dto }, requestContext);
    }
    createRequest(dto: CreateCatalogRequestDto, requestContext: RequestContext) {
        return this.ms.send('CATALOG', 'CREATE_CATALOG_REQUEST', dto, requestContext);
    }
    requests(query: RequestQueryDto, requestContext: RequestContext) {
        return this.ms.send('CATALOG', 'LIST_CATALOG_REQUESTS', query, requestContext);
    }
    resolve(id: string, dto: ResolveRequestDto, requestContext: RequestContext) {
        return this.ms.send('CATALOG', 'UPDATE_CATALOG_REQUEST', { id, ...dto }, requestContext);
    }
}
