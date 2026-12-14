import type { VersionStatus } from '@/shared/domain/labels';

export type FieldType = 'answer' | 'text' | 'textarea' | 'number' | 'integer' | 'date' | 'catalog' | 'catalog-multi' | 'ip' | 'internet-link';
export type Answer = 'SI' | 'NO' | 'NA';
export type ContextKind = 'evaluation' | 'equipment' | 'evaluation+equipment' | 'evaluation+aggregate' | 'links';

export interface FieldSpec {
  key: string;
  label: string;
  type: FieldType;
  required: 'yes' | 'no' | 'cond';
  excelColumn?: string;
  catalog?: string;
  filterBy?: string;
  maxLength?: number;
  min?: number;
  exclusiveMin?: boolean;
  sensitive?: boolean;
  condition?: { field: string; in?: string[]; filled?: boolean };
  unique?: boolean;
  help?: string;
}

export interface QuestionSpec {
  code: string;
  excelColumn: string;
  label: string;
}

export interface ContextDefinition {
  context: string;
  screen: string;
  title: string;
  kind: ContextKind;
  description: string;
  questions: QuestionSpec[];
  fields: FieldSpec[];
  equipmentEnabledWhen?: { question: string; answer: Answer };
  allowGrouped?: boolean;
}

export interface InventoryVersion {
  id: string;
  unitId: string;
  number: number;
  status: VersionStatus;
  progress: number;
  rowVersion: number;
  basedOnVersionId: string | null;
  createdAt: string;
  updatedAt: string;
  createdByUsername: string | null;
  submittedAt: string | null;
  submittedByUsername: string | null;
  reviewedAt: string | null;
  reviewedByUsername: string | null;
  isCurrent?: boolean;
  isDraft?: boolean;
}

export interface ContextProgress {
  context: string;
  title: string;
  screen: string;
  enabled: boolean;
  required: number;
  completed: number;
  progress: number;
  records: number;
  notApplicable: boolean;
  pending: string[];
}

export interface Observation {
  id: string;
  versionId: string;
  context: string | null;
  observation: string;
  actorUsername: string;
  createdAt: string;
}

export interface InventorySummary {
  unitId: string;
  enabledContexts: string[];
  draft: InventoryVersion | null;
  current: InventoryVersion | null;
  progress: { progress: number; required: number; completed: number; contexts: ContextProgress[] } | null;
  observations: Observation[];
}

export interface EvaluationAnswerRow {
  id: string;
  questionCode: string;
  answer: Answer;
  justification: string | null;
}

export interface EvaluationData {
  versionId?: string;
  rowVersion?: number;
  answers: EvaluationAnswerRow[];
  state: { notApplicable: boolean; justification: string | null } | null;
}

export type Attributes = Record<string, unknown>;

export interface InventoryItem {
  id: string;
  equipmentId?: string;
  code?: string;
  origin?: 'MANUAL' | 'AGRUPADO' | 'IMPORTACION';
  linkIdentifier?: string;
  attributes: Attributes;
  updatedAt?: string;
}

export interface ItemsData {
  versionId: string | null;
  status?: VersionStatus;
  rowVersion?: number;
  items: InventoryItem[];
  catalogLabels: Record<string, string>;
}

export interface VersionDetail {
  version: InventoryVersion;
  contexts: {
    context: string;
    title: string;
    answers: EvaluationAnswerRow[];
    state: EvaluationData['state'];
    items: InventoryItem[];
    catalogLabels: Record<string, string>;
  }[];
  observations: Observation[];
}

export const ANSWER_LABEL: Record<Answer, string> = { SI: 'Sí', NO: 'No', NA: 'No aplica' };
export const ORIGIN_LABEL = { MANUAL: 'Manual', AGRUPADO: 'Agrupado', IMPORTACION: 'Importación' } as const;

/** HIS-01 "Comparar": diferencias de una versión a otra (misma unidad). */
export interface AnswerDiff {
  questionCode: string;
  label: string;
  from: { answer: Answer; justification: string | null } | null;
  to: { answer: Answer; justification: string | null } | null;
}

export interface ItemSnapshot {
  key: string;
  label: string;
  attributes: Attributes;
}

export interface ContextDiff {
  context: string;
  title: string;
  changed: boolean;
  answers: AnswerDiff[];
  notApplicable: {
    from: { notApplicable: boolean; justification: string | null };
    to: { notApplicable: boolean; justification: string | null };
  } | null;
  items: {
    added: ItemSnapshot[];
    removed: ItemSnapshot[];
    changed: { key: string; label: string; fields: { field: string; label: string; from: unknown; to: unknown }[] }[];
  };
  catalogLabels: Record<string, string>;
}

export interface VersionComparison {
  from: InventoryVersion;
  to: InventoryVersion;
  contexts: ContextDiff[];
}
