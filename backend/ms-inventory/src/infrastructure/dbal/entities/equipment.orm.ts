import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, Unique } from 'typeorm';

import { InventoryContext } from 'lib/shared/constants';

/**
 * Bien tecnológico con ID interno global invariable (RN-08). Su ubicación actual es unit_id;
 * el código del propietario es único dentro de la unidad. Las características viven en EquipmentRecord por versión.
 */
@Entity({ schema: 'inventory', name: 'equipment' })
@Unique('uq_equipment_unit_code', ['unitId', 'code'])
export class EquipmentORM {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Index()
    @Column({ name: 'unit_id', type: 'uuid' })
    unitId: string;

    @Column({ type: 'enum', enum: InventoryContext, enumName: 'inventory_context' })
    context: InventoryContext;

    @Column({ name: 'owner_id', type: 'uuid' })
    ownerId: string;

    /** Código del propietario (MSP, CNT u otro); texto para conservar ceros. */
    @Column({ type: 'varchar', length: 80 })
    code: string;

    @Column({ name: 'origin', type: 'varchar', length: 20, default: 'MANUAL' })
    origin: 'MANUAL' | 'AGRUPADO' | 'IMPORTACION';

    @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
    createdAt: Date;

    @Column({ name: 'created_by', type: 'uuid' })
    createdBy: string;
}
