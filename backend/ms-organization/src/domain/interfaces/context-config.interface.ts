import type { InventoryContext } from '../constants/inventory-contexts';
import type { UnitType } from '../constants/unit-types';

/** ADM-05: habilitación de un contexto para un tipo de unidad. Sin registro = habilitado. */
export interface ContextConfig {
    unitType: UnitType;
    context: InventoryContext;
    enabled: boolean;
}
