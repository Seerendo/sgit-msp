import { EvaluationAnswer, InventoryContext } from 'lib/shared/constants';

export interface IAnswerData {
    questionCode: string;
    answer: EvaluationAnswer;
    justification?: string;
}

export interface IEvaluationData {
    unitId: string;
    context: InventoryContext;
    answers: IAnswerData[];
    /** Declaración "No aplica" para el contexto completo (contextos de registros sin elementos). */
    notApplicable?: boolean;
    notApplicableJustification?: string;
    rowVersion?: number;
}

export interface IEquipmentData {
    unitId: string;
    context: InventoryContext;
    attributes: Record<string, any>;
    rowVersion?: number;
}

export interface IGroupedEquipmentData {
    unitId: string;
    context: InventoryContext;
    common: Record<string, any>;
    items: { code: string; serialNumber?: string }[];
    rowVersion?: number;
}

export interface IEquipmentUpdateData {
    unitId: string;
    recordId: string;
    attributes: Record<string, any>;
    rowVersion?: number;
}

export interface ILanData {
    unitId: string;
    aggregates: Record<string, any>[];
    rowVersion?: number;
}

export interface IInternetLinkData {
    unitId: string;
    linkId?: string;
    attributes: Record<string, any>;
    rowVersion?: number;
}

export type VersionSelector = 'draft' | 'current' | string;

export interface IReviewReturnData {
    versionId: string;
    observations: { context?: InventoryContext; observation: string }[];
}

export interface ITransferRequestData {
    equipmentId: string;
    destinationUnitId: string;
    transferDate: string;
    reasonId: string;
    notes?: string;
}

export interface IQuerySearch {
    unitIds?: string[];
    context?: InventoryContext;
    statusId?: string;
    /** current: aprobada vigente · draft: borrador · history: aprobada vigente a la fecha `asOf`. */
    version?: 'current' | 'draft' | 'history';
    /** Fecha de corte (YYYY-MM-DD) para version = history. */
    asOf?: string;
    /** Unidad territorial (Dirección Provincial, Oficina Técnica…): incluye todas sus unidades descendientes. */
    territoryUnitId?: string;
    search?: string;
    page?: number;
    size?: number;
}
