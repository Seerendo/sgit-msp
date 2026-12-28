import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { InventoryContext } from '../../../domain/constants/inventory-contexts';

/** Declaración "No aplica" de un contexto de inventory.context_state. Única por (versión, contexto). */
@Entity({ schema: 'inventory', name: 'context_state', synchronize: false })
export class ORMContextState {
    @PrimaryGeneratedColumn('uuid', { name: 'id' })
    id: string;

    @Column({ name: 'version_id', type: 'uuid' })
    versionId: string;

    @Column({ name: 'context', type: 'enum', enum: InventoryContext, enumName: 'inventory_context' })
    context: InventoryContext;

    @Column({ name: 'not_applicable', type: 'boolean' })
    notApplicable: boolean;

    @Column({ name: 'justification', type: 'varchar', length: 500, nullable: true })
    justification: string | null;
}
