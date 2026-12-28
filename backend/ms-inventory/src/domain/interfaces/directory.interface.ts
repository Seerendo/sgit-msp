import type { InventoryContext } from '../constants/inventory-contexts';
import type { CatalogItemRef, UnitRef } from './catalog-item.interface';

// Tokens de inyección: las interfaces no existen en tiempo de ejecución
export const CATALOG_DIRECTORY = Symbol('CATALOG_DIRECTORY');
export const ORGANIZATION_DIRECTORY = Symbol('ORGANIZATION_DIRECTORY');

/** Puerto hacia ms-catalog. */
export interface CatalogDirectory {
    // Valores existentes indexados por id; los inexistentes no aparecen
    findItemsByIds(ids: string[], requestId: string): Promise<Record<string, CatalogItemRef>>;
    findItems(catalogCode: string, requestId: string): Promise<CatalogItemRef[]>;
}

/** Puerto hacia ms-organization. */
export interface OrganizationDirectory {
    findEnabledContexts(unitId: string, requestId: string): Promise<InventoryContext[]>;
    // Unidades existentes indexadas por id
    findUnitsByIds(ids: string[], requestId: string): Promise<Record<string, UnitRef>>;
    // La unidad territorial y todas sus descendientes
    findDescendantIds(unitId: string, requestId: string): Promise<string[]>;
}
