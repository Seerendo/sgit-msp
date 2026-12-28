/** Catálogos: institucionales (solo administrador, RN-12) y tecnológicos (editables con auditoría). */
export enum CatalogKind {
    INSTITUCIONAL = 'INSTITUCIONAL',
    TECNOLOGICO = 'TECNOLOGICO',
}

/** Estado de una solicitud de cambio a un catálogo institucional (ADM-04). */
export enum CatalogRequestStatus {
    PENDIENTE = 'PENDIENTE',
    APROBADA = 'APROBADA',
    RECHAZADA = 'RECHAZADA',
}

// Tope de solicitudes listadas: el administrador las atiende de las más recientes a las más antiguas
export const MAX_LISTED_REQUESTS = 200;
