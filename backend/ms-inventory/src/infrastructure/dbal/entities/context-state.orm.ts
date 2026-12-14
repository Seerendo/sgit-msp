import { Column, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';

import { InventoryContext } from 'lib/shared/constants';

/** Declaración "No aplica" de un contexto habilitado sin registros (ej.: la unidad no tiene servidores). */
@Entity({ schema: 'inventory', name: 'context_state' })
@Unique(['versionId', 'context'])
export class ContextStateORM {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ name: 'version_id', type: 'uuid' })
    versionId: string;

    @Column({ type: 'enum', enum: InventoryContext, enumName: 'inventory_context' })
    context: InventoryContext;

    @Column({ name: 'not_applicable', type: 'boolean', default: false })
    notApplicable: boolean;

    @Column({ type: 'varchar', length: 500, nullable: true })
    justification: string | null;
}
