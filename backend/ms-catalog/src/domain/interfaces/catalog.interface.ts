export interface IItemSearch {
    catalogCode: string;
    parentItemId?: string;
    search?: string;
    includeInactive?: boolean;
}

export interface IItemData {
    catalogCode: string;
    name: string;
    parentItemId?: string;
    active?: boolean;
}

export interface ICatalogRequestData {
    catalogCode: string;
    proposedValue: string;
    parentItemId?: string;
    reason?: string;
}

export interface IResolveRequestData {
    id: string;
    approve: boolean;
    resolution?: string;
}
