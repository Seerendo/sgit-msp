import type { InventoryContext } from '../constants/inventory-contexts';
import type { ImportBatchStatus } from '../constants/inventory-status';
import type { Attributes } from './inventory.interface';

export interface ImportRowError {
    row: number;
    field?: string;
    cause: string;
}

/** Lote de carga masiva (IMP-01/IMP-02): solo equipos nuevos, sin sobrescribir. */
export interface ImportBatch {
    id: string;
    createdAt: string;
    updatedAt: string;
    rowVersion: number;
    unitId: string;
    context: InventoryContext;
    fileName: string;
    status: ImportBatchStatus;
    totalRows: number;
    validRows: number;
    errorRows: number;
    duplicates: number;
    errors: ImportRowError[];
    // Filas validadas listas para importar (atributos normalizados)
    rows: Attributes[];
    createdBy: string;
    importedAt: string | null;
}

export type NewImportBatch = Omit<ImportBatch, 'id' | 'createdAt' | 'updatedAt' | 'rowVersion' | 'importedAt'>;

// Token de inyección: las interfaces no existen en tiempo de ejecución
export const IMPORT_BATCH_REPOSITORY = Symbol('IMPORT_BATCH_REPOSITORY');

/** Puerto de lotes de carga masiva. */
export interface ImportBatchRepository {
    create(batch: NewImportBatch): Promise<ImportBatch>;
    findById(id: string): Promise<ImportBatch | null>;
}
