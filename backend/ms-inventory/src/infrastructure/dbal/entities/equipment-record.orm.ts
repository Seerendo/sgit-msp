import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique, UpdateDateColumn } from 'typeorm';

import { InventoryContext } from 'lib/shared/constants';

import { EquipmentORM } from './equipment.orm';

/** Características de un equipo dentro de una versión de inventario (versión de equipo). */
@Entity({ schema: 'inventory', name: 'equipment_record' })
@Unique(['versionId', 'equipmentId'])
export class EquipmentRecordORM {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Index()
    @Column({ name: 'version_id', type: 'uuid' })
    versionId: string;

    @Column({ name: 'equipment_id', type: 'uuid' })
    equipmentId: string;

    @ManyToOne(() => EquipmentORM)
    @JoinColumn({ name: 'equipment_id' })
    equipment: EquipmentORM;

    @Index()
    @Column({ type: 'enum', enum: InventoryContext, enumName: 'inventory_context' })
    context: InventoryContext;

    /** Atributos según FieldSpec del contexto (IDs de catálogo, valores numéricos, texto). */
    @Column({ type: 'jsonb' })
    attributes: Record<string, any>;

    @Column({ name: 'updated_by', type: 'uuid', nullable: true })
    updatedBy: string | null;

    @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
    updatedAt: Date;
}
