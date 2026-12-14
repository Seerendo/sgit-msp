import { Injectable } from '@nestjs/common';

import { CatalogPattern } from 'lib/modules/proxy';
import { AuthUser } from 'lib/shared';

import { MsClientService } from '../../common/services/ms-client.service';
import { CreateCatalogRequestDto, CreateItemDto, ItemQueryDto, RequestQueryDto, ResolveRequestDto, UpdateItemDto } from '../dto/catalogs.dto';

@Injectable()
export class CatalogsService {
    constructor(private readonly ms: MsClientService) {}

    catalogs(user: AuthUser) {
        return this.ms.send(this.ms.catalog, CatalogPattern.CAT_CATALOGS_LIST, {}, user);
    }
    items(catalogCode: string, query: ItemQueryDto, user: AuthUser) {
        return this.ms.send(this.ms.catalog, CatalogPattern.CAT_ITEMS_LIST, { catalogCode, ...query }, user);
    }
    createItem(catalogCode: string, dto: CreateItemDto, user: AuthUser) {
        return this.ms.send(this.ms.catalog, CatalogPattern.CAT_ITEM_CREATE, { catalogCode, ...dto }, user);
    }
    updateItem(id: string, dto: UpdateItemDto, user: AuthUser) {
        return this.ms.send(this.ms.catalog, CatalogPattern.CAT_ITEM_UPDATE, { id, changes: dto }, user);
    }
    createRequest(dto: CreateCatalogRequestDto, user: AuthUser) {
        return this.ms.send(this.ms.catalog, CatalogPattern.CAT_REQUEST_CREATE, dto, user);
    }
    requests(query: RequestQueryDto, user: AuthUser) {
        return this.ms.send(this.ms.catalog, CatalogPattern.CAT_REQUESTS_LIST, query, user);
    }
    resolve(id: string, dto: ResolveRequestDto, user: AuthUser) {
        return this.ms.send(this.ms.catalog, CatalogPattern.CAT_REQUEST_RESOLVE, { id, ...dto }, user);
    }
}
