import { InventoryContext, UnitType } from 'lib/shared/constants';

export interface IUnitSearch {
    type?: UnitType;
    parentId?: string;
    /** Busca descendientes de esta unidad (Dirección Provincial / Oficina Técnica). */
    ancestorId?: string;
    search?: string;
    onlyAssigned?: boolean;
    page?: number;
    size?: number;
}

export interface IUnitData {
    type: UnitType;
    officialCode: string;
    name: string;
    parentId?: string;
    typologyId?: string;
    active?: boolean;
}

export interface IContextConfigData {
    unitType: UnitType;
    context: InventoryContext;
    enabled: boolean;
}
