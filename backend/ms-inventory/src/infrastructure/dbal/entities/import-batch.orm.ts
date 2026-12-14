import { Column, Entity, Index } from 'typeorm';

import { AuditedEntity } from 'lib/shared/base-class';
import { ImportBatchStatus, InventoryContext } from 'lib/shared/constants';

export interface ImportRowError {
    row: number;
    field?: string;
    cause: string;
}

/** Lote de carga masiva (IMP-01/IMP-02): solo nuevos equipos, sin sobrescribir. */
@Entity({ schema: 'inventory', name: 'import_batch' })
export class ImportBatchORM extends AuditedEntity {
    @Index()
    @Column({ name: 'unit_id', type: 'uuid' })
    unitId: string;

    @Column({ type: 'enum', enum: InventoryContext, enumName: 'inventory_context' })
    context: InventoryContext;

    @Column({ name: 'file_name', type: 'varchar', length: 255 })
    fileName: string;

    @Column({ type: 'enum', enum: ImportBatchStatus, enumName: 'import_batch_status' })
    status: ImportBatchStatus;

    @Column({ name: 'total_rows', type: 'int', default: 0 })
    totalRows: number;

    @Column({ name: 'valid_rows', type: 'int', default: 0 })
    validRows: number;

    @Column({ name: 'error_rows', type: 'int', default: 0 })
    errorRows: number;

    @Column({ type: 'int', default: 0 })
    duplicates: number;

    @Column({ type: 'jsonb', default: () => "'[]'" })
    errors: ImportRowError[];

    /** Filas validadas listas para importar (atributos normalizados). */
    @Column({ type: 'jsonb', default: () => "'[]'" })
    rows: Record<string, any>[];

    @Column({ name: 'created_by', type: 'uuid' })
    createdBy: string;

    @Column({ name: 'imported_at', type: 'timestamptz', nullable: true })
    importedAt: Date | null;
}
