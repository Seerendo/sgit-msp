import { Inject, Injectable } from '@nestjs/common';
import { AUDIT_LOG } from '../../domain/interfaces/audit-log.interface';
import type { AuditLog } from '../../domain/interfaces/audit-log.interface';
import type { Catalog, CatalogItem } from '../../domain/interfaces/catalog.interface';
import { CATALOG_REPOSITORY } from '../../domain/interfaces/catalog.repository.interface';
import type { CatalogRepository } from '../../domain/interfaces/catalog.repository.interface';
import { normalizeName } from '../../domain/services/catalog-names';
import { canEditCatalog, isValidParent } from '../../domain/services/catalog-rules';
import { ErrorMessage } from 'lib/errors/error-message.enum';
import { rpcError, toRpcException } from 'lib/errors/rpc-error.helper';
import type { CreateCatalogItemDto, ListCatalogItemsDto, UpdateCatalogItemDto } from '../dtos/catalog-item.dto';
import type { CatalogItemView, CatalogView } from '../interfaces/catalog-view.interface';
import type { RequestContext } from '../interfaces/request-context.interface';
import { toCatalogItemView } from '../mappers/catalog-view.mapper';

const LOCATION = 'CatalogService';

/** Casos de uso de catálogos y sus valores (RN-12: institucionales solo administrador; tecnológicos con auditoría). */
@Injectable()
export class CatalogService {
    constructor(
        @Inject(CATALOG_REPOSITORY) private readonly catalogRepository: CatalogRepository,
        @Inject(AUDIT_LOG) private readonly auditLog: AuditLog,
    ) {}

    async listCatalogs(): Promise<CatalogView[]> {
        try {
            return await this.catalogRepository.findCatalogs();
        } catch (error) {
            throw toRpcException(error, LOCATION, 'listCatalogs');
        }
    }

    async listItems(query: ListCatalogItemsDto): Promise<CatalogItemView[]> {
        try {
            const catalog = await this.getCatalog(query.catalogCode, 'listItems');
            const items = await this.catalogRepository.findItems({
                catalogId: catalog.id,
                parentItemId: query.parentItemId,
                normalizedSearch: query.search ? normalizeName(query.search) : undefined,
                includeInactive: query.includeInactive ?? false,
            });
            return items.map(toCatalogItemView);
        } catch (error) {
            throw toRpcException(error, LOCATION, 'listItems');
        }
    }

    // Existencia, estado y nombre de los valores que referencia un inventario (lo usa ms-inventory)
    async listItemsByIds(ids: string[]): Promise<CatalogItemView[]> {
        try {
            const unique = [...new Set(ids.filter(Boolean))];
            if (!unique.length) return [];
            return (await this.catalogRepository.findItemsByIds(unique)).map(toCatalogItemView);
        } catch (error) {
            throw toRpcException(error, LOCATION, 'listItemsByIds');
        }
    }

    async createItem(data: CreateCatalogItemDto, context: RequestContext): Promise<CatalogItemView> {
        try {
            const catalog = await this.getCatalog(data.catalogCode, 'createItem');
            this.assertCanEdit(catalog, context, 'createItem');
            if (catalog.parentCatalogCode || data.parentItemId) {
                const parent = data.parentItemId ? await this.catalogRepository.findItemById(data.parentItemId) : null;
                if (!isValidParent(catalog, parent)) throw rpcError(ErrorMessage.INVALID_PARENT_ITEM, LOCATION, 'createItem');
            }
            const normalizedName = normalizeName(data.name);
            const parentItemId = data.parentItemId ?? null;
            if (await this.catalogRepository.existsItem(catalog.id, normalizedName, parentItemId)) {
                throw rpcError(ErrorMessage.CATALOG_ITEM_ALREADY_EXISTS, LOCATION, 'createItem');
            }
            const item = await this.catalogRepository.saveItem({
                catalogId: catalog.id,
                name: data.name.trim(),
                normalizedName,
                parentItemId,
                active: data.active ?? true,
                sort: 0,
                createdBy: context.user?.sub ?? null,
            });
            const view = toCatalogItemView(item);
            void this.audit(context, 'CATALOG_ITEM_CREATED', item.id, null, view);
            return view;
        } catch (error) {
            throw toRpcException(error, LOCATION, 'createItem');
        }
    }

    async updateItem(data: UpdateCatalogItemDto, context: RequestContext): Promise<CatalogItemView> {
        try {
            const item = await this.catalogRepository.findItemById(data.id);
            if (!item) throw rpcError(ErrorMessage.CATALOG_ITEM_NOT_FOUND, LOCATION, 'updateItem');
            const catalog = await this.getCatalog(item.catalogCode, 'updateItem');
            this.assertCanEdit(catalog, context, 'updateItem');
            const changes: Partial<Pick<CatalogItem, 'name' | 'normalizedName' | 'active'>> = {};
            const normalizedName = data.name ? normalizeName(data.name) : item.normalizedName;
            if (data.name && normalizedName !== item.normalizedName) {
                if (await this.catalogRepository.existsItem(item.catalogId, normalizedName, item.parentItemId, item.id)) {
                    throw rpcError(ErrorMessage.CATALOG_ITEM_ALREADY_EXISTS, LOCATION, 'updateItem');
                }
                Object.assign(changes, { name: data.name.trim(), normalizedName });
            }
            if (data.active !== undefined) changes.active = data.active;
            const updated = await this.catalogRepository.updateItem(item.id, changes);
            const view = toCatalogItemView(updated);
            void this.audit(context, 'CATALOG_ITEM_UPDATED', item.id, toCatalogItemView(item), view);
            return view;
        } catch (error) {
            throw toRpcException(error, LOCATION, 'updateItem');
        }
    }

    private async getCatalog(code: string, fn: string): Promise<Catalog> {
        const catalog = await this.catalogRepository.findCatalogByCode(code);
        if (!catalog) throw rpcError(ErrorMessage.CATALOG_NOT_FOUND, LOCATION, fn);
        return catalog;
    }

    private assertCanEdit(catalog: Catalog, context: RequestContext, fn: string): void {
        if (!canEditCatalog(catalog, context.user?.profile)) throw rpcError(ErrorMessage.INSTITUTIONAL_CATALOG_FORBIDDEN, LOCATION, fn);
    }

    private audit(context: RequestContext, action: string, entityId: string, before: CatalogItemView | null, after: CatalogItemView): Promise<void> {
        return this.auditLog.record(context.requestId, {
            action,
            entity: 'catalog_item',
            entityId,
            actorId: context.user?.sub,
            actorUsername: context.user?.username,
            before,
            after,
        });
    }
}
