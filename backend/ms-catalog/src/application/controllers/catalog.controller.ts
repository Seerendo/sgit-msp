import { Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';

import { CatalogPattern } from 'lib/modules/proxy';
import { BasePayload } from 'lib/shared';

import { ICatalogRequestData, IItemData, IItemSearch, IResolveRequestData } from '../../domain/interfaces/catalog.interface';
import { CatalogRequestStatus } from '../../infrastructure/dbal/entities';
import { CatalogService } from '../services/catalog.service';

@Controller()
export class CatalogController {
    constructor(private readonly catalogService: CatalogService) {}

    @MessagePattern(CatalogPattern.CAT_CATALOGS_LIST)
    catalogs() {
        return this.catalogService.listCatalogs();
    }

    @MessagePattern(CatalogPattern.CAT_ITEMS_LIST)
    items(@Payload() payload: BasePayload<IItemSearch>) {
        return this.catalogService.listItems(payload.data);
    }

    @MessagePattern(CatalogPattern.CAT_ITEMS_VALIDATE)
    validate(@Payload() payload: BasePayload<{ ids: string[] }>) {
        return this.catalogService.validate(payload.data.ids);
    }

    @MessagePattern(CatalogPattern.CAT_ITEM_CREATE)
    create(@Payload() payload: BasePayload<IItemData>) {
        return this.catalogService.createItem(payload.data, payload.user);
    }

    @MessagePattern(CatalogPattern.CAT_ITEM_UPDATE)
    update(@Payload() payload: BasePayload<{ id: string; changes: Partial<IItemData> }>) {
        return this.catalogService.updateItem(payload.data.id, payload.data.changes, payload.user);
    }

    @MessagePattern(CatalogPattern.CAT_REQUEST_CREATE)
    createRequest(@Payload() payload: BasePayload<ICatalogRequestData>) {
        return this.catalogService.createRequest(payload.data, payload.user);
    }

    @MessagePattern(CatalogPattern.CAT_REQUESTS_LIST)
    listRequests(@Payload() payload: BasePayload<{ status?: CatalogRequestStatus }>) {
        return this.catalogService.listRequests(payload.data?.status);
    }

    @MessagePattern(CatalogPattern.CAT_REQUEST_RESOLVE)
    resolveRequest(@Payload() payload: BasePayload<IResolveRequestData>) {
        return this.catalogService.resolveRequest(payload.data, payload.user);
    }
}
