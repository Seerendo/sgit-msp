import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

import { InventoryContext } from 'lib/shared/constants';

/** REV-02: observación, actor y fecha. */
@Entity({ schema: 'inventory', name: 'review_observation' })
export class ReviewObservationORM {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Index()
    @Column({ name: 'version_id', type: 'uuid' })
    versionId: string;

    @Column({ type: 'enum', enum: InventoryContext, enumName: 'inventory_context', nullable: true })
    context: InventoryContext | null;

    @Column({ type: 'text' })
    observation: string;

    @Column({ name: 'actor_id', type: 'uuid' })
    actorId: string;

    @Column({ name: 'actor_username', type: 'varchar', length: 60 })
    actorUsername: string;

    @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
    createdAt: Date;
}
