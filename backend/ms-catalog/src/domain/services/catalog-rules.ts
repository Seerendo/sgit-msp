import { CatalogKind } from '../constants/catalog-kinds';
import { ADMIN_PROFILE } from '../constants/profiles';
import type { Catalog, CatalogItem } from '../interfaces/catalog.interface';

// RN-12: los catálogos institucionales solo los modifica el administrador; los tecnológicos, cualquier usuario autorizado
export function canEditCatalog(catalog: Catalog, profile: string | undefined): boolean {
    return catalog.kind !== CatalogKind.INSTITUCIONAL || profile === ADMIN_PROFILE;
}

// Un valor de una lista dependiente debe colgar de un valor del catálogo padre (ej.: un modelo de una marca)
export function isValidParent(catalog: Catalog, parent: CatalogItem | null): boolean {
    return !!parent && parent.catalogCode === catalog.parentCatalogCode;
}
