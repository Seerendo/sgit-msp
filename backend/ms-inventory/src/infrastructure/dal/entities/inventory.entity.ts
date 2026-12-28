import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

/** Inventario de una unidad de inventory.inventory. */
@Entity({ schema: 'inventory', name: 'inventory', synchronize: false })
export class ORMInventory {
    @PrimaryGeneratedColumn('uuid', { name: 'id' })
    id: string;

    @Column({ name: 'unit_id', type: 'uuid' })
    unitId: string;

    @Column({ name: 'current_version_id', type: 'uuid', nullable: true })
    currentVersionId: string | null;

    @Column({ name: 'draft_version_id', type: 'uuid', nullable: true })
    draftVersionId: string | null;

    @Column({ name: 'last_number', type: 'int' })
    lastNumber: number;

    @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
    createdAt: Date;
}
