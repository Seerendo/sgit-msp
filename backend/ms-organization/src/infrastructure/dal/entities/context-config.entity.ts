import { Column, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { InventoryContext } from '../../../domain/constants/inventory-contexts';
import { UnitType } from '../../../domain/constants/unit-types';

/** Habilitación de un contexto por tipo de unidad de organization.context_config (ADM-05). */
@Entity({ schema: 'organization', name: 'context_config', synchronize: false })
export class ORMContextConfig {
    @PrimaryGeneratedColumn('uuid', { name: 'id' })
    id: string;

    @Column({ name: 'unit_type', type: 'enum', enum: UnitType, enumName: 'unit_type' })
    unitType: UnitType;

    @Column({ name: 'context', type: 'enum', enum: InventoryContext, enumName: 'inventory_context' })
    context: InventoryContext;

    @Column({ name: 'enabled', type: 'boolean' })
    enabled: boolean;

    @Column({ name: 'updated_by', type: 'uuid', nullable: true })
    updatedBy: string | null;

    @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
    updatedAt: Date;
}
