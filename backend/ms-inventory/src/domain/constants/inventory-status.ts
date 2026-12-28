/** Estados de versión de inventario (RN-02). */
export enum InventoryVersionStatus {
    EN_EDICION = 'EN_EDICION',
    PENDIENTE_REVISION = 'PENDIENTE_REVISION',
    APROBADO = 'APROBADO',
    OBSERVADO = 'OBSERVADO',
    // Versión aprobada sustituida por otra más reciente (RN-04: no se elimina)
    HISTORICO = 'HISTORICO',
}

// Estados del borrador que admiten edición; un borrador OBSERVADO vuelve a EN_EDICION al editarse
export const EDITABLE_STATUSES: readonly InventoryVersionStatus[] = [InventoryVersionStatus.EN_EDICION, InventoryVersionStatus.OBSERVADO];

// Versiones aprobadas: la vigente y las sustituidas
export const APPROVED_STATUSES: readonly InventoryVersionStatus[] = [InventoryVersionStatus.APROBADO, InventoryVersionStatus.HISTORICO];

/** Respuesta de evaluación (Sí / No / No aplica). RN-06: "pendiente" = sin respuesta. */
export enum EvaluationAnswer {
    SI = 'SI',
    NO = 'NO',
    NA = 'NA',
}

export enum TransferStatus {
    SOLICITADO = 'SOLICITADO',
    RECIBIDO = 'RECIBIDO',
    CANCELADO = 'CANCELADO',
}

export enum ImportBatchStatus {
    VALIDADO = 'VALIDADO',
    CON_ERRORES = 'CON_ERRORES',
    IMPORTADO = 'IMPORTADO',
}

// Cómo ingresó un equipo al inventario
export type EquipmentOrigin = 'MANUAL' | 'AGRUPADO' | 'IMPORTACION';
