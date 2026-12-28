import { InventoryContext } from '../constants/inventory-contexts';
import { UnitType } from '../constants/unit-types';
import { contextMatrix, enabledContexts } from './context-matrix';

describe('context-matrix', () => {
    it('todo habilitado por defecto y respeta lo configurado', () => {
        const matrix = contextMatrix([{ unitType: UnitType.MSP, context: InventoryContext.RED_LAN, enabled: false }]);
        expect(matrix).toHaveLength(Object.values(UnitType).length);
        const msp = matrix.find((row) => row.unitType === UnitType.MSP);
        expect(msp?.contexts.find((c) => c.context === InventoryContext.RED_LAN)?.enabled).toBe(false);
        expect(msp?.contexts.find((c) => c.context === InventoryContext.SERVIDORES)?.enabled).toBe(true);
    });

    it('quita los contextos deshabilitados', () => {
        const contexts = enabledContexts([{ unitType: UnitType.MSP, context: InventoryContext.FIREWALL, enabled: false }]);
        expect(contexts).not.toContain(InventoryContext.FIREWALL);
        expect(contexts).toHaveLength(Object.values(InventoryContext).length - 1);
    });
});
