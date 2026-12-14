import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

/** Inventario de una unidad (cada unidad mantiene su propio inventario). */
@Entity({ schema: 'inventory', name: 'inventory' })
export class InventoryORM {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ name: 'unit_id', type: 'uuid', unique: true })
    unitId: string;

    /** Última versión aprobada vigente (RN-01). */
    @Column({ name: 'current_version_id', type: 'uuid', nullable: true })
    currentVersionId: string | null;

    /** Borrador editable (RN-01: uno por unidad). */
    @Column({ name: 'draft_version_id', type: 'uuid', nullable: true })
    draftVersionId: string | null;

    @Column({ name: 'last_number', type: 'int', default: 0 })
    lastNumber: number;

    @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
    createdAt: Date;
}
