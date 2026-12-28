import { InventoryContext } from '../constants/inventory-contexts';
import { UnitType } from '../constants/unit-types';
import type { ContextConfig } from '../interfaces/context-config.interface';

export interface ContextMatrixRow {
    unitType: UnitType;
    contexts: { context: InventoryContext; enabled: boolean }[];
}

// Matriz completa tipo de unidad × contexto; lo que no tiene registro está habilitado
export function contextMatrix(configs: ContextConfig[]): ContextMatrixRow[] {
    return Object.values(UnitType).map((unitType) => ({
        unitType,
        contexts: Object.values(InventoryContext).map((context) => ({
            context,
            enabled: configs.find((config) => config.unitType === unitType && config.context === context)?.enabled ?? true,
        })),
    }));
}

// Contextos habilitados de una unidad: todos menos los deshabilitados para su tipo
export function enabledContexts(disabled: ContextConfig[]): InventoryContext[] {
    return Object.values(InventoryContext).filter((context) => !disabled.some((config) => config.context === context));
}
