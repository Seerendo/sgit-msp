import { Column, Entity } from 'typeorm';
import { InventoryContext } from '../../../domain/constants/inventory-contexts';
import { ImportBatchStatus } from '../../../domain/constants/inventory-status';
import type { ImportRowError } from '../../../domain/interfaces/import-batch.interface';
import type { Attributes } from '../../../domain/interfaces/inventory.interface';
import { ORMAuditedColumns } from './audited-columns.entity';

/** Lote de carga masiva de inventory.import_batch. */
@Entity({ schema: 'inventory', name: 'import_batch', synchronize: false })
export class ORMImportBatch extends ORMAuditedColumns {
    @Column({ name: 'unit_id', type: 'uuid' })
    unitId: string;

    @Column({ name: 'context', type: 'enum', enum: InventoryContext, enumName: 'inventory_context' })
    context: InventoryContext;

    @Column({ name: 'file_name', type: 'varchar', length: 255 })
    fileName: string;

    @Column({ name: 'status', type: 'enum', enum: ImportBatchStatus, enumName: 'import_batch_status' })
    status: ImportBatchStatus;

    @Column({ name: 'total_rows', type: 'int' })
    totalRows: number;

    @Column({ name: 'valid_rows', type: 'int' })
    validRows: number;

    @Column({ name: 'error_rows', type: 'int' })
    errorRows: number;

    @Column({ name: 'duplicates', type: 'int' })
    duplicates: number;

    @Column({ name: 'errors', type: 'jsonb' })
    errors: ImportRowError[];

    @Column({ name: 'rows', type: 'jsonb' })
    rows: Attributes[];

    @Column({ name: 'created_by', type: 'uuid' })
    createdBy: string;

    @Column({ name: 'imported_at', type: 'timestamptz', nullable: true })
    importedAt: Date | null;
}
