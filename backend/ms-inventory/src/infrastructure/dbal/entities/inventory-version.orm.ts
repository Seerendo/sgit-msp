import { Column, Entity, Index, Unique } from 'typeorm';

import { AuditedEntity } from 'lib/shared/base-class';
import { InventoryContext, InventoryVersionStatus } from 'lib/shared/constants';

/** Versión de inventario. Las aprobadas son inmutables (HIS-01). row_version controla concurrencia (RN-14). */
@Entity({ schema: 'inventory', name: 'inventory_version' })
@Unique(['inventoryId', 'number'])
export class InventoryVersionORM extends AuditedEntity {
    @Column({ name: 'inventory_id', type: 'uuid' })
    inventoryId: string;

    @Index()
    @Column({ name: 'unit_id', type: 'uuid' })
    unitId: string;

    @Column({ type: 'int' })
    number: number;

    @Index()
    @Column({ type: 'enum', enum: InventoryVersionStatus, enumName: 'inventory_version_status', default: InventoryVersionStatus.EN_EDICION })
    status: InventoryVersionStatus;

    @Column({ name: 'based_on_version_id', type: 'uuid', nullable: true })
    basedOnVersionId: string | null;

    /** Contextos habilitados al momento del envío (snapshot). */
    @Column({ name: 'enabled_contexts', type: 'jsonb', default: () => "'[]'" })
    enabledContexts: InventoryContext[];

    @Column({ type: 'numeric', precision: 5, scale: 2, default: 0, transformer: { to: (v) => v, from: (v) => Number(v) } })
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
