import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { InventoryContext } from '../../../domain/constants/inventory-contexts';

/** Observación de revisión de inventory.review_observation. */
@Entity({ schema: 'inventory', name: 'review_observation', synchronize: false })
export class ORMReviewObservation {
    @PrimaryGeneratedColumn('uuid', { name: 'id' })
    id: string;

    @Column({ name: 'version_id', type: 'uuid' })
    versionId: string;

    @Column({ name: 'context', type: 'enum', enum: InventoryContext, enumName: 'inventory_context', nullable: true })
    context: InventoryContext | null;

    @Column({ name: 'observation', type: 'text' })
    observation: string;

    @Column({ name: 'actor_id', type: 'uuid' })
    actorId: string;

    @Column({ name: 'actor_username', type: 'varchar', length: 60 })
    actorUsername: string;

    @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
    createdAt: Date;
}
