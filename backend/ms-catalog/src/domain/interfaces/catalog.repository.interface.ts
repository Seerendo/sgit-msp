import type { Catalog, CatalogItem, ItemFilter, NewCatalogItem } from './catalog.interface';

// Token de inyección: las interfaces no existen en tiempo de ejecución
export const CATALOG_REPOSITORY = Symbol('CATALOG_REPOSITORY');

/** Puerto de catálogos y sus valores. La implementación vive en infraestructura. */
export interface CatalogRepository {
    findCatalogs(): Promise<Catalog[]>;
    findCatalogByCode(code: string): Promise<Catalog | null>;
    saveCatalog(catalog: Omit<Catalog, 'id'>): Promise<Catalog>;
    findItems(filter: ItemFilter): Promise<CatalogItem[]>;
    findItemById(id: string): Promise<CatalogItem | null>;
    findItemsByIds(ids: string[]): Promise<CatalogItem[]>;
    // ¿Existe otro valor con el mismo nombre normalizado bajo el mismo padre?
    existsItem(catalogId: string, normalizedName: string, parentItemId: string | null, exceptId?: string): Promise<boolean>;
    saveItem(item: NewCatalogItem): Promise<CatalogItem>;
    updateItem(id: string, changes: Partial<Pick<CatalogItem, 'name' | 'normalizedName' | 'active'>>): Promise<CatalogItem>;
}
