import type { Catalog, CatalogRequest } from '../../domain/interfaces/catalog.interface';

export type CatalogView = Omit<Catalog, never>;

export interface CatalogItemView {
    id: string;
    catalogCode: string;
    name: string;
    parentItemId: string | null;
    active: boolean;
}

export type CatalogRequestView = CatalogRequest;

export interface CatalogRequestResolutionView {
    request: CatalogRequestView;
    item: CatalogItemView | null;
}
