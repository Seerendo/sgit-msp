import type { CatalogKind, CatalogRequestStatus } from '../constants/catalog-kinds';

export interface Catalog {
    id: string;
    code: string;
    name: string;
    kind: CatalogKind;
    // Catálogo padre para listas dependientes (ej.: MODEL depende de BRAND)
    parentCatalogCode: string | null;
}

export interface CatalogItem {
    id: string;
    catalogId: string;
    catalogCode: string;
    name: string;
    // Nombre normalizado (minúsculas, sin tildes ni espacios extremos) para control de duplicidad
    normalizedName: string;
    parentItemId: string | null;
    active: boolean;
}

export interface NewCatalogItem {
    catalogId: string;
    name: string;
    normalizedName: string;
    parentItemId: string | null;
    active: boolean;
    sort: number;
    createdBy: string | null;
}

export interface ItemFilter {
    catalogId: string;
    parentItemId?: string;
    // Texto ya normalizado con normalizeName
    normalizedSearch?: string;
    includeInactive: boolean;
}

export interface CatalogRequest {
    id: string;
    createdAt: string;
    updatedAt: string;
    rowVersion: number;
    catalogCode: string;
    proposedValue: string;
    parentItemId: string | null;
    reason: string | null;
    status: CatalogRequestStatus;
    requestedBy: string;
    requestedByUsername: string;
    resolvedBy: string | null;
    resolvedAt: string | null;
    resolution: string | null;
}

export type NewCatalogRequest = Pick<
    CatalogRequest,
    'catalogCode' | 'proposedValue' | 'parentItemId' | 'reason' | 'requestedBy' | 'requestedByUsername'
>;

export type CatalogRequestResolution = Pick<CatalogRequest, 'status' | 'resolvedBy' | 'resolution'>;
