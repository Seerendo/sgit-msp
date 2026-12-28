import type { ImportBatch } from '../../../domain/interfaces/import-batch.interface';
import type {
    ContextState,
    Equipment,
    EquipmentRecord,
    EvaluationAnswerRecord,
    InternetLink,
    Inventory,
    InventoryVersion,
    LanAggregate,
    ReviewObservation,
} from '../../../domain/interfaces/inventory.interface';
import type { Transfer } from '../../../domain/interfaces/transfer.interface';
import type { ORMContextState } from '../entities/context-state.entity';
import type { ORMEquipment } from '../entities/equipment.entity';
import type { ORMEquipmentRecord } from '../entities/equipment-record.entity';
import type { ORMEvaluationAnswer } from '../entities/evaluation-answer.entity';
import type { ORMImportBatch } from '../entities/import-batch.entity';
import type { ORMInternetLink } from '../entities/internet-link.entity';
import type { ORMInventory } from '../entities/inventory.entity';
import type { ORMInventoryVersion } from '../entities/inventory-version.entity';
import type { ORMLanAggregate } from '../entities/lan-aggregate.entity';
import type { ORMReviewObservation } from '../entities/review-observation.entity';
import type { ORMTransfer } from '../entities/transfer.entity';

const iso = (date: Date | null): string | null => date?.toISOString() ?? null;

export const toInventory = (entity: ORMInventory): Inventory => ({
    id: entity.id,
    unitId: entity.unitId,
    currentVersionId: entity.currentVersionId,
    draftVersionId: entity.draftVersionId,
    lastNumber: entity.lastNumber,
});

export const toInventoryVersion = (entity: ORMInventoryVersion): InventoryVersion => ({
    id: entity.id,
    inventoryId: entity.inventoryId,
    unitId: entity.unitId,
    number: entity.number,
    status: entity.status,
    basedOnVersionId: entity.basedOnVersionId,
    enabledContexts: entity.enabledContexts,
    progress: entity.progress,
    rowVersion: entity.rowVersion,
    createdAt: entity.createdAt.toISOString(),
    updatedAt: entity.updatedAt.toISOString(),
    createdBy: entity.createdBy,
    createdByUsername: entity.createdByUsername,
    submittedAt: iso(entity.submittedAt),
    submittedBy: entity.submittedBy,
    submittedByUsername: entity.submittedByUsername,
    reviewedAt: iso(entity.reviewedAt),
    reviewedBy: entity.reviewedBy,
    reviewedByUsername: entity.reviewedByUsername,
});

export const toEvaluationAnswer = (entity: ORMEvaluationAnswer): EvaluationAnswerRecord => ({
    id: entity.id,
    versionId: entity.versionId,
    context: entity.context,
    questionCode: entity.questionCode,
    answer: entity.answer,
    justification: entity.justification,
    updatedAt: entity.updatedAt.toISOString(),
});

export const toContextState = (entity: ORMContextState): ContextState => ({
    id: entity.id,
    versionId: entity.versionId,
    context: entity.context,
    notApplicable: entity.notApplicable,
    justification: entity.justification,
});

export const toEquipment = (entity: ORMEquipment): Equipment => ({
    id: entity.id,
    unitId: entity.unitId,
    context: entity.context,
    ownerId: entity.ownerId,
    code: entity.code,
    origin: entity.origin,
    createdAt: entity.createdAt.toISOString(),
    createdBy: entity.createdBy,
});

// El registro siempre se consulta con su equipo
export const toEquipmentRecord = (entity: ORMEquipmentRecord, equipment: ORMEquipment): EquipmentRecord => ({
    id: entity.id,
    versionId: entity.versionId,
    equipmentId: entity.equipmentId,
    context: entity.context,
    attributes: entity.attributes,
    updatedBy: entity.updatedBy,
    updatedAt: entity.updatedAt.toISOString(),
    equipment: toEquipment(equipment),
});

export const toLanAggregate = (entity: ORMLanAggregate): LanAggregate => ({
    id: entity.id,
    versionId: entity.versionId,
    attributes: entity.attributes,
});

export const toInternetLink = (entity: ORMInternetLink): InternetLink => ({
    id: entity.id,
    versionId: entity.versionId,
    linkIdentifier: entity.linkIdentifier,
    attributes: entity.attributes,
});

export const toReviewObservation = (entity: ORMReviewObservation): ReviewObservation => ({
    id: entity.id,
    versionId: entity.versionId,
    context: entity.context,
    observation: entity.observation,
    actorId: entity.actorId,
    actorUsername: entity.actorUsername,
    createdAt: entity.createdAt.toISOString(),
});

export const toTransfer = (entity: ORMTransfer): Transfer => ({
    id: entity.id,
    createdAt: entity.createdAt.toISOString(),
    updatedAt: entity.updatedAt.toISOString(),
    rowVersion: entity.rowVersion,
    equipmentId: entity.equipmentId,
    equipmentCode: entity.equipmentCode,
    originUnitId: entity.originUnitId,
    destinationUnitId: entity.destinationUnitId,
    status: entity.status,
    transferDate: entity.transferDate,
    reasonId: entity.reasonId,
    notes: entity.notes,
    requestedBy: entity.requestedBy,
    requestedByUsername: entity.requestedByUsername,
    receivedBy: entity.receivedBy,
    receivedByUsername: entity.receivedByUsername,
    receivedAt: iso(entity.receivedAt),
    receptionNotes: entity.receptionNotes,
});

export const toImportBatch = (entity: ORMImportBatch): ImportBatch => ({
    id: entity.id,
    createdAt: entity.createdAt.toISOString(),
    updatedAt: entity.updatedAt.toISOString(),
    rowVersion: entity.rowVersion,
    unitId: entity.unitId,
    context: entity.context,
    fileName: entity.fileName,
    status: entity.status,
    totalRows: entity.totalRows,
    validRows: entity.validRows,
    errorRows: entity.errorRows,
    duplicates: entity.duplicates,
    errors: entity.errors,
    rows: entity.rows,
    createdBy: entity.createdBy,
    importedAt: iso(entity.importedAt),
});
