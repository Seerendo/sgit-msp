import type { InventoryContext } from '../constants/inventory-contexts';
import type { UnitType } from '../constants/unit-types';
import type { ContextConfig } from './context-config.interface';

// Token de inyección: las interfaces no existen en tiempo de ejecución
export const CONTEXT_CONFIG_REPOSITORY = Symbol('CONTEXT_CONFIG_REPOSITORY');

/** Puerto de la configuración de contextos por tipo de unidad (ADM-05). */
export interface ContextConfigRepository {
    findAll(): Promise<ContextConfig[]>;
    find(unitType: UnitType, context: InventoryContext): Promise<ContextConfig | null>;
    findDisabled(unitType: UnitType): Promise<ContextConfig[]>;
    upsert(config: ContextConfig, updatedBy: string | null): Promise<void>;
}
