import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { InventoryContext } from '../../../domain/constants/inventory-contexts';
import type { EquipmentOrigin } from '../../../domain/constants/inventory-status';

/** Bien tecnológico de inventory.equipment. Código único por unidad (uq_equipment_unit_code). */
@Entity({ schema: 'inventory', name: 'equipment', synchronize: false })
export class ORMEquipment {
    @PrimaryGeneratedColumn('uuid', { name: 'id' })
    id: string;

    @Column({ name: 'unit_id', type: 'uuid' })
    unitId: string;

    @Column({ name: 'context', type: 'enum', enum: InventoryContext, enumName: 'inventory_context' })
    context: InventoryContext;

    @Column({ name: 'owner_id', type: 'uuid' })
    ownerId: string;

    @Column({ name: 'code', type: 'varchar', length: 80 })
    code: string;

    @Column({ name: 'origin', type: 'varchar', length: 20 })
    origin: EquipmentOrigin;

    @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
    createdAt: Date;

    @Column({ name: 'created_by', type: 'uuid' })
    createdBy: string;
}
