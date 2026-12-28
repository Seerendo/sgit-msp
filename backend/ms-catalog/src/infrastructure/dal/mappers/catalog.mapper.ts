import type { Catalog, CatalogItem, CatalogRequest } from '../../../domain/interfaces/catalog.interface';
import type { ORMCatalog } from '../entities/catalog.entity';
import type { ORMCatalogItem } from '../entities/catalog-item.entity';
import type { ORMCatalogRequest } from '../entities/catalog-request.entity';

export function toCatalog(entity: ORMCatalog): Catalog {
    return { id: entity.id, code: entity.code, name: entity.name, kind: entity.kind, parentCatalogCode: entity.parentCatalogCode };
}

// El código del catálogo llega por la relación catalog, que el repositorio siempre carga
export function toCatalogItem(entity: ORMCatalogItem): CatalogItem {
    return {
        id: entity.id,
        catalogId: entity.catalogId,
        catalogCode: entity.catalog?.code ?? '',
        name: entity.name,
        normalizedName: entity.normalizedName,
        parentItemId: entity.parentItemId,
        active: entity.active,
    };
}

export function toCatalogRequest(entity: ORMCatalogRequest): CatalogRequest {
    return {
        id: entity.id,
        createdAt: entity.createdAt.toISOString(),
        updatedAt: entity.updatedAt.toISOString(),
        rowVersion: entity.rowVersion,
        catalogCode: entity.catalogCode,
        proposedValue: entity.proposedValue,
        parentItemId: entity.parentItemId,
        reason: entity.reason,
        status: entity.status,
        requestedBy: entity.requestedBy,
        requestedByUsername: entity.requestedByUsername,
        resolvedBy: entity.resolvedBy,
        resolvedAt: entity.resolvedAt ? entity.resolvedAt.toISOString() : null,
        resolution: entity.resolution,
    };
}
