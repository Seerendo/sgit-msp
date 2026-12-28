import { Controller } from '@nestjs/common';
import { MessagePattern, Payload, Transport } from '@nestjs/microservices';
import type { AuthUser } from 'lib/dto/auth-user.interface';
import { rpcValidationPipe } from 'lib/validation/rpc-validation.pipe';
import { CatalogItemsByIdsDto, CreateCatalogItemDto, ListCatalogItemsDto, UpdateCatalogItemDto } from '../dtos/catalog-item.dto';
import { CreateCatalogRequestDto, ListCatalogRequestsDto, ResolveCatalogRequestDto } from '../dtos/catalog-request.dto';
import type { CatalogItemView, CatalogRequestResolutionView, CatalogRequestView, CatalogView } from '../interfaces/catalog-view.interface';
import { CatalogRequestService } from '../services/catalog-request.service';
import { CatalogService } from '../services/catalog.service';

@Controller()
export class CatalogController {
    constructor(
        private readonly catalogService: CatalogService,
        private readonly catalogRequestService: CatalogRequestService,
    ) {}

    @MessagePattern('LIST_CATALOGS', Transport.TCP)
    async listCatalogs(): Promise<CatalogView[]> {
        return this.catalogService.listCatalogs();
    }

    @MessagePattern('LIST_CATALOG_ITEMS', Transport.TCP)
    async listItems(@Payload('body', rpcValidationPipe) body: ListCatalogItemsDto): Promise<CatalogItemView[]> {
        return this.catalogService.listItems(body);
    }

    @MessagePattern('LIST_CATALOG_ITEMS_BY_IDS', Transport.TCP)
    async listItemsByIds(@Payload('body', rpcValidationPipe) body: CatalogItemsByIdsDto): Promise<CatalogItemView[]> {
        return this.catalogService.listItemsByIds(body.ids);
    }

    @MessagePattern('CREATE_CATALOG_ITEM', Transport.TCP)
    async createItem(
        @Payload('body', rpcValidationPipe) body: CreateCatalogItemDto,
        @Payload('requestId') requestId: string,
        @Payload('user') user: AuthUser,
    ): Promise<CatalogItemView> {
        return this.catalogService.createItem(body, { requestId, user });
    }

    @MessagePattern('UPDATE_CATALOG_ITEM', Transport.TCP)
    async updateItem(
        @Payload('body', rpcValidationPipe) body: UpdateCatalogItemDto,
        @Payload('requestId') requestId: string,
        @Payload('user') user: AuthUser,
    ): Promise<CatalogItemView> {
        return this.catalogService.updateItem(body, { requestId, user });
    }

    @MessagePattern('CREATE_CATALOG_REQUEST', Transport.TCP)
    async createRequest(
        @Payload('body', rpcValidationPipe) body: CreateCatalogRequestDto,
        @Payload('requestId') requestId: string,
        @Payload('user') user: AuthUser,
    ): Promise<CatalogRequestView> {
        return this.catalogRequestService.createRequest(body, { requestId, user });
    }

    @MessagePattern('LIST_CATALOG_REQUESTS', Transport.TCP)
    async listRequests(@Payload('body', rpcValidationPipe) body: ListCatalogRequestsDto): Promise<CatalogRequestView[]> {
        return this.catalogRequestService.listRequests(body.status);
    }

    @MessagePattern('UPDATE_CATALOG_REQUEST', Transport.TCP)
    async resolveRequest(
        @Payload('body', rpcValidationPipe) body: ResolveCatalogRequestDto,
        @Payload('requestId') requestId: string,
        @Payload('user') user: AuthUser,
    ): Promise<CatalogRequestResolutionView> {
        return this.catalogRequestService.resolveRequest(body, { requestId, user });
    }
}
