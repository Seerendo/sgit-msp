/** Valor de catálogo según ms-catalog. */
export interface CatalogItemRef {
    id: string;
    catalogCode: string;
    name: string;
    parentItemId: string | null;
    active: boolean;
}

/** Unidad organizacional según ms-organization. */
export interface UnitRef {
    id: string;
    type: string;
    officialCode: string;
    name: string;
}
