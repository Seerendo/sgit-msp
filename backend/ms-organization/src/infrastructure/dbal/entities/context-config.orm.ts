import { Column, Entity, PrimaryGeneratedColumn, Unique, UpdateDateColumn } from 'typeorm';

import { InventoryContext, UnitType } from 'lib/shared/constants';

/** ADM-05: habilitación de contextos por tipo de unidad. Sin registro = habilitado. */
@Entity({ schema: 'organization', name: 'context_config' })
@Unique(['unitType', 'context'])
export class ContextConfigORM {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ name: 'unit_type', type: 'enum', enum: UnitType, enumName: 'unit_type' })
    unitType: UnitType;

    @Column({ type: 'enum', enum: InventoryContext, enumName: 'inventory_context' })
    context: InventoryContext;

    @Column({ type: 'boolean', default: true })
    enabled: boolean;

    @Column({ name: 'updated_by', type: 'uuid', nullable: true })
    updatedBy: string | null;

    @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
    updatedAt: Date;
}
