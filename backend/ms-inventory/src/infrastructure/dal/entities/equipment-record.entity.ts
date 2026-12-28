import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { InventoryContext } from '../../../domain/constants/inventory-contexts';
import type { Attributes } from '../../../domain/interfaces/inventory.interface';
import { ORMEquipment } from './equipment.entity';

/** Características de un equipo en una versión, de inventory.equipment_record. Único por (versión, equipo). */
@Entity({ schema: 'inventory', name: 'equipment_record', synchronize: false })
export class ORMEquipmentRecord {
    @PrimaryGeneratedColumn('uuid', { name: 'id' })
    id: string;

    @Column({ name: 'version_id', type: 'uuid' })
    versionId: string;

    @Column({ name: 'equipment_id', type: 'uuid' })
    equipmentId: string;

    @ManyToOne(() => ORMEquipment)
    @JoinColumn({ name: 'equipment_id' })
    equipment?: ORMEquipment;

    @Column({ name: 'context', type: 'enum', enum: InventoryContext, enumName: 'inventory_context' })
    context: InventoryContext;

    @Column({ name: 'attributes', type: 'jsonb' })
    attributes: Attributes;

    @Column({ name: 'updated_by', type: 'uuid', nullable: true })
    updatedBy: string | null;

    @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
    updatedAt: Date;
}
