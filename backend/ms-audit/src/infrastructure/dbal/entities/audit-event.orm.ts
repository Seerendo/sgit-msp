import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

/** Registro de auditoría append-only (AUD-01). */
@Entity({ schema: 'audit', name: 'audit_event' })
@Index(['occurredAt'])
@Index(['entity', 'entityId'])
export class AuditEventORM {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ name: 'occurred_at', type: 'timestamptz' })
    occurredAt: Date;

    @Index()
    @Column({ name: 'actor_id', type: 'uuid', nullable: true })
    actorId: string | null;

    @Column({ name: 'actor_username', type: 'varchar', length: 60, nullable: true })
    actorUsername: string | null;

    @Index()
    @Column({ type: 'varchar', length: 60 })
    action: string;

    @Column({ type: 'varchar', length: 60 })
    entity: string;

    @Column({ name: 'entity_id', type: 'varchar', length: 120, nullable: true })
    entityId: string | null;

    @Index()
    @Column({ name: 'unit_id', type: 'uuid', nullable: true })
    unitId: string | null;

    @Column({ type: 'jsonb', nullable: true })
    before: Record<string, any> | null;

    @Column({ type: 'jsonb', nullable: true })
    after: Record<string, any> | null;

    @Column({ type: 'varchar', length: 40 })
    source: string;

    @CreateDateColumn({ name: 'recorded_at', type: 'timestamptz' })
    recordedAt: Date;
}
