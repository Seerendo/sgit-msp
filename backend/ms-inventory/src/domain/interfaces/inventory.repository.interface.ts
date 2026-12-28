import type { InventoryContext } from '../constants/inventory-contexts';
import type { InventoryVersionStatus } from '../constants/inventory-status';
import type {
    ContextState,
    Equipment,
    EquipmentChanges,
    EquipmentRecord,
    EvaluationAnswerRecord,
    InternetLink,
    Inventory,
    InventoryChanges,
    InventoryVersion,
    LanAggregate,
    NewContextState,
    NewEquipment,
    NewEquipmentRecord,
    NewEvaluationAnswer,
    NewInventoryVersion,
    NewReviewObservation,
    Pagination,
    ReviewObservation,
    Attributes,
    VersionChanges,
    VersionContent,
} from './inventory.interface';
import type { Transfer, TransferReception } from './transfer.interface';

// Token de inyección: las interfaces no existen en tiempo de ejecución
export const INVENTORY_REPOSITORY = Symbol('INVENTORY_REPOSITORY');

// De qué versión se consultan los registros: la aprobada vigente, el borrador o la aprobada vigente a una fecha de corte
export type RecordSource = { kind: 'current' } | { kind: 'draft' } | { kind: 'history'; cutoff: Date };

export interface RecordFilter {
    source: RecordSource;
    // null = sin restricción por unidad
    unitIds: string[] | null;
    context?: InventoryContext;
    statusId?: string;
    // Fragmento del código de inventario
    search?: string;
}

export interface StatusSummary {
    status: InventoryVersionStatus;
    count: number;
    averageProgress: number;
}

export interface ContextCount {
    context: InventoryContext;
    count: number;
}

// Campo de un contexto que referencia la identificación de un enlace de Servicios de Internet
export interface LinkReferenceField {
    context: InventoryContext;
    field: string;
}

/** Puerto de inventarios, versiones y su contenido. Las escrituras de varios pasos se hacen dentro de transaction. */
export interface InventoryRepository {
    // Crea el inventario de la unidad la primera vez que se consulta
    findOrCreateInventory(unitId: string): Promise<Inventory>;
    findVersion(id: string): Promise<InventoryVersion | null>;
    // Versiones de la unidad, la más reciente primero
    findVersions(unitId: string): Promise<InventoryVersion[]>;
    findAnswers(versionId: string, context?: InventoryContext): Promise<EvaluationAnswerRecord[]>;
    findContextState(versionId: string, context: InventoryContext): Promise<ContextState | null>;
    // Registros de equipos con su equipo; con contexto, ordenados por código
    findRecords(versionId: string, context?: InventoryContext): Promise<EquipmentRecord[]>;
    findLanAggregates(versionId: string): Promise<LanAggregate[]>;
    findInternetLinks(versionId: string): Promise<InternetLink[]>;
    // Más recientes primero
    findObservations(versionId: string): Promise<ReviewObservation[]>;
    findVersionContent(versionId: string): Promise<VersionContent>;
    // Versiones pendientes de revisión, la más antigua primero; unitIds null = sin restricción
    findPendingReviews(unitIds: string[] | null, pagination: Pagination): Promise<[InventoryVersion[], number]>;
    // Versiones de trabajo (borrador o, sin él, la vigente) agrupadas por estado
    summarizeWorkingVersions(unitIds: string[] | null): Promise<StatusSummary[]>;
    countEquipmentByContext(unitIds: string[] | null): Promise<ContextCount[]>;
    findEquipment(id: string): Promise<Equipment | null>;
    findEquipmentByCodes(unitId: string, codes: string[]): Promise<Equipment[]>;
    existsEquipmentCode(unitId: string, code: string): Promise<boolean>;
    searchEquipment(unitId: string, code: string, limit: number): Promise<Equipment[]>;
    // Registros ordenados por unidad, contexto y código
    findRecordPage(filter: RecordFilter, pagination: Pagination): Promise<[EquipmentRecord[], number]>;
    findRecordList(filter: RecordFilter, limit: number): Promise<EquipmentRecord[]>;
    transaction<T>(work: (transaction: InventoryTransaction) => Promise<T>): Promise<T>;
}

/** Operaciones dentro de una transacción de inventario: todo se confirma o se revierte junto. */
export interface InventoryTransaction {
    findOrCreateInventory(unitId: string): Promise<Inventory>;
    // Bloquea el inventario hasta el fin de la transacción y lo devuelve actualizado
    lockInventory(inventoryId: string): Promise<Inventory>;
    updateInventory(id: string, changes: InventoryChanges): Promise<void>;
    // Bloquea la versión hasta el fin de la transacción
    lockVersion(id: string): Promise<InventoryVersion | null>;
    getVersion(id: string): Promise<InventoryVersion>;
    createVersion(version: NewInventoryVersion): Promise<InventoryVersion>;
    // Toda modificación incrementa rowVersion: invalida las copias que otros usuarios tengan abiertas (RN-14)
    updateVersion(id: string, changes: VersionChanges): Promise<void>;
    copyVersionContent(fromVersionId: string, toVersionId: string): Promise<void>;
    findAnswer(versionId: string, questionCode: string): Promise<EvaluationAnswerRecord | null>;
    upsertAnswer(answer: NewEvaluationAnswer): Promise<void>;
    upsertContextState(state: NewContextState): Promise<void>;
    findEquipment(id: string): Promise<Equipment>;
    findEquipmentByCodes(unitId: string, codes: string[]): Promise<Equipment[]>;
    existsEquipmentCode(unitId: string, code: string): Promise<boolean>;
    createEquipment(equipment: NewEquipment): Promise<Equipment>;
    updateEquipment(id: string, changes: EquipmentChanges): Promise<void>;
    findRecord(id: string, versionId: string): Promise<EquipmentRecord | null>;
    findRecordOfEquipment(versionId: string, equipmentId: string): Promise<EquipmentRecord | null>;
    // Devuelve el id del registro creado
    createRecord(record: NewEquipmentRecord): Promise<string>;
    updateRecordAttributes(id: string, attributes: Attributes, updatedBy: string): Promise<void>;
    deleteRecordOfEquipment(versionId: string, equipmentId: string): Promise<void>;
    replaceLanAggregates(versionId: string, aggregates: Attributes[]): Promise<void>;
    findInternetLinks(versionId: string): Promise<InternetLink[]>;
    findInternetLink(id: string, versionId: string): Promise<InternetLink | null>;
    createInternetLink(versionId: string, linkIdentifier: string, attributes: Attributes): Promise<InternetLink>;
    updateInternetLink(id: string, linkIdentifier: string, attributes: Attributes): Promise<void>;
    // Cambia la identificación de un enlace en los registros de la versión que lo referencian
    renameLinkReferences(versionId: string, fields: LinkReferenceField[], from: string, to: string): Promise<void>;
    createObservations(observations: NewReviewObservation[]): Promise<void>;
    lockTransfer(id: string): Promise<Transfer | null>;
    receiveTransfer(id: string, reception: TransferReception): Promise<Transfer>;
    markBatchImported(id: string): Promise<void>;
}
