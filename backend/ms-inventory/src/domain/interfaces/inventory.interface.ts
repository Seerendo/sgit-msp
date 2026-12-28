import type { InventoryContext } from '../constants/inventory-contexts';
import type { EquipmentOrigin, EvaluationAnswer, InventoryVersionStatus } from '../constants/inventory-status';

// Atributos de un registro según los FieldSpec de su contexto (ids de catálogo, números, texto)
export type Attributes = Record<string, unknown>;

/** Inventario de una unidad: cada unidad mantiene el suyo. */
export interface Inventory {
    id: string;
    unitId: string;
    // Última versión aprobada vigente (RN-01)
    currentVersionId: string | null;
    // Borrador editable: uno por unidad (RN-01)
    draftVersionId: string | null;
    lastNumber: number;
}

export type InventoryChanges = Partial<Pick<Inventory, 'currentVersionId' | 'draftVersionId' | 'lastNumber'>>;

/** Versión de inventario. Las aprobadas son inmutables (HIS-01); rowVersion controla la concurrencia (RN-14). */
export interface InventoryVersion {
    id: string;
    inventoryId: string;
    unitId: string;
    number: number;
    status: InventoryVersionStatus;
    basedOnVersionId: string | null;
    // Contextos habilitados al enviar (copia del momento)
    enabledContexts: InventoryContext[];
    progress: number;
    rowVersion: number;
    createdAt: string;
    updatedAt: string;
    createdBy: string;
    createdByUsername: string;
    submittedAt: string | null;
    submittedBy: string | null;
    submittedByUsername: string | null;
    reviewedAt: string | null;
    reviewedBy: string | null;
    reviewedByUsername: string | null;
}

export type NewInventoryVersion = Pick<
    InventoryVersion,
    'inventoryId' | 'unitId' | 'number' | 'basedOnVersionId' | 'createdBy' | 'createdByUsername'
>;

export interface VersionChanges {
    status?: InventoryVersionStatus;
    enabledContexts?: InventoryContext[];
    progress?: number;
    submitted?: { by: string; username: string };
    reviewed?: { by: string; username: string };
}

export interface EvaluationAnswerRecord {
    id: string;
    versionId: string;
    context: InventoryContext;
    questionCode: string;
    answer: EvaluationAnswer;
    justification: string | null;
    updatedAt: string;
}

export type NewEvaluationAnswer = Pick<EvaluationAnswerRecord, 'versionId' | 'context' | 'questionCode' | 'answer' | 'justification'>;

/** Declaración "No aplica" de un contexto habilitado sin registros (ej.: la unidad no tiene servidores). */
export interface ContextState {
    id: string;
    versionId: string;
    context: InventoryContext;
    notApplicable: boolean;
    justification: string | null;
}

export type NewContextState = Omit<ContextState, 'id'>;

/**
 * Bien tecnológico con id interno global invariable (RN-08). Su ubicación actual es unitId; el código del propietario
 * es único dentro de la unidad. Las características viven en EquipmentRecord, por versión.
 */
export interface Equipment {
    id: string;
    unitId: string;
    context: InventoryContext;
    ownerId: string;
    // Código del propietario (MSP, CNT u otro): texto para conservar ceros
    code: string;
    origin: EquipmentOrigin;
    createdAt: string;
    createdBy: string;
}

export type NewEquipment = Pick<Equipment, 'unitId' | 'context' | 'ownerId' | 'code' | 'origin' | 'createdBy'>;

export type EquipmentChanges = Partial<Pick<Equipment, 'unitId' | 'code' | 'ownerId'>>;

/** Características de un equipo dentro de una versión de inventario. */
export interface EquipmentRecord {
    id: string;
    versionId: string;
    equipmentId: string;
    context: InventoryContext;
    attributes: Attributes;
    updatedBy: string | null;
    updatedAt: string;
    equipment: Equipment;
}

export type NewEquipmentRecord = Pick<EquipmentRecord, 'versionId' | 'equipmentId' | 'context' | 'attributes' | 'updatedBy'>;

/** Agregado LAN por categoría y estado: no son bienes individuales. */
export interface LanAggregate {
    id: string;
    versionId: string;
    attributes: Attributes;
}

/** Enlace de Internet: varios por unidad, con identificación única por versión. */
export interface InternetLink {
    id: string;
    versionId: string;
    linkIdentifier: string;
    attributes: Attributes;
}

/** REV-02: observación, actor y fecha. */
export interface ReviewObservation {
    id: string;
    versionId: string;
    context: InventoryContext | null;
    observation: string;
    actorId: string;
    actorUsername: string;
    createdAt: string;
}

export type NewReviewObservation = Omit<ReviewObservation, 'id' | 'createdAt'>;

// Contenido completo de una versión
export interface VersionContent {
    answers: EvaluationAnswerRecord[];
    states: ContextState[];
    records: EquipmentRecord[];
    lans: LanAggregate[];
    links: InternetLink[];
}

export interface Pagination {
    page: number;
    size: number;
}

// Forma de página que ya consume el frontend: se conserva totalCount y totalPages
export interface Page<T> {
    items: T[];
    page: number;
    size: number;
    totalCount: number;
    totalPages: number;
}
