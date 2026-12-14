'use client';

import { createContext, useContext } from 'react';

/** Unidad cuyo inventario se está editando (para campos que dependen de otros registros, como el enlace del firewall). */
export const InventoryUnitContext = createContext<string | null>(null);

export const useInventoryUnit = () => useContext(InventoryUnitContext);
