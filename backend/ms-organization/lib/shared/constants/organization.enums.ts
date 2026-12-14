/** Jerarquía organizacional (PDF §01): MSP → Planta Central / Dirección Provincial → Oficina Técnica → Establecimiento. */
export enum UnitType {
    MSP = 'MSP',
    PLANTA_CENTRAL = 'PLANTA_CENTRAL',
    DIRECCION_PROVINCIAL = 'DIRECCION_PROVINCIAL',
    OFICINA_TECNICA = 'OFICINA_TECNICA',
    ESTABLECIMIENTO_SALUD = 'ESTABLECIMIENTO_SALUD',
}

/** Tipo de padre permitido para cada tipo de unidad. */
export const ALLOWED_PARENT: Record<UnitType, UnitType[]> = {
    [UnitType.MSP]: [],
    [UnitType.PLANTA_CENTRAL]: [UnitType.MSP],
    [UnitType.DIRECCION_PROVINCIAL]: [UnitType.MSP],
    [UnitType.OFICINA_TECNICA]: [UnitType.DIRECCION_PROVINCIAL],
    [UnitType.ESTABLECIMIENTO_SALUD]: [UnitType.OFICINA_TECNICA],
};
