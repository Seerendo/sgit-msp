import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

/** Evento de audit.audit_event. Registro que solo se agrega: nunca se actualiza ni se borra (AUD-01). */
@Entity({ schema: 'audit', name: 'audit_event', synchronize: false })
export class ORMAuditEvent {
    @PrimaryGeneratedColumn('uuid', { name: 'id' })
    id: string;

    @Column({ name: 'occurred_at', type: 'timestamptz' })
    occurredAt: Date;

    @Column({ name: 'actor_id', type: 'uuid', nullable: true })
    actorId: string | null;

    @Column({ name: 'actor_username', type: 'varchar', length: 60, nullable: true })
    actorUsername: string | null;

    @Column({ name: 'action', type: 'varchar', length: 60 })
    action: string;

    @Column({ name: 'entity', type: 'varchar', length: 60 })
    entity: string;

    @Column({ name: 'entity_id', type: 'varchar', length: 120, nullable: true })
    entityId: string | null;

    @Column({ name: 'unit_id', type: 'uuid', nullable: true })
    unitId: string | null;

    @Column({ name: 'before', type: 'jsonb', nullable: true })
    before: Record<string, unknown> | null;

    @Column({ name: 'after', type: 'jsonb', nullable: true })
    after: Record<string, unknown> | null;

    @Column({ name: 'source', type: 'varchar', length: 40 })
    source: string;

    @CreateDateColumn({ name: 'recorded_at', type: 'timestamptz' })
    recordedAt: Date;
}
