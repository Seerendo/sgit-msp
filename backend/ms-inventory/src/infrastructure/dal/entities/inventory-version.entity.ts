import { Column, Entity } from 'typeorm';
import { InventoryContext } from '../../../domain/constants/inventory-contexts';
import { InventoryVersionStatus } from '../../../domain/constants/inventory-status';
import { ORMAuditedColumns } from './audited-columns.entity';

// numeric de PostgreSQL llega como texto: se convierte a número
const numericTransformer = { to: (value: number): number => value, from: (value: string | null): number => Number(value ?? 0) };

/** Versión de inventario de inventory.inventory_version. */
@Entity({ schema: 'inventory', name: 'inventory_version', synchronize: false })
export class ORMInventoryVersion extends ORMAuditedColumns {
    @Column({ name: 'inventory_id', type: 'uuid' })
    inventoryId: string;

    @Column({ name: 'unit_id', type: 'uuid' })
    unitId: string;

    @Column({ name: 'number', type: 'int' })
    number: number;

    @Column({ name: 'status', type: 'enum', enum: InventoryVersionStatus, enumName: 'inventory_version_status' })
    status: InventoryVersionStatus;

    @Column({ name: 'based_on_version_id', type: 'uuid', nullable: true })
    basedOnVersionId: string | null;

    @Column({ name: 'enabled_contexts', type: 'jsonb' })
    enabledContexts: InventoryContext[];

    @Column({ name: 'progress', type: 'numeric', precision: 5, scale: 2, transformer: numericTransformer })
    progress: number;

    @Column({ name: 'created_by', type: 'uuid' })
    createdBy: string;

    @Column({ name: 'created_by_username', type: 'varchar', length: 60 })
    createdByUsername: string;

    @Column({ name: 'submitted_at', type: 'timestamptz', nullable: true })
    submittedAt: Date | null;

    @Column({ name: 'submitted_by', type: 'uuid', nullable: true })
    submittedBy: string | null;

    @Column({ name: 'submitted_by_username', type: 'varchar', length: 60, nullable: true })
    submittedByUsername: string | null;

    @Column({ name: 'reviewed_at', type: 'timestamptz', nullable: true })
    reviewedAt: Date | null;

    @Column({ name: 'reviewed_by', type: 'uuid', nullable: true })
    reviewedBy: string | null;

    @Column({ name: 'reviewed_by_username', type: 'varchar', length: 60, nullable: true })
    reviewedByUsername: string | null;
}
