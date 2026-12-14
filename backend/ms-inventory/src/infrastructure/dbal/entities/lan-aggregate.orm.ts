import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

/** Agregado LAN por categoría y estado (no son bienes individuales). */
@Entity({ schema: 'inventory', name: 'lan_aggregate' })
export class LanAggregateORM {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Index()
    @Column({ name: 'version_id', type: 'uuid' })
    versionId: string;

    @Column({ type: 'jsonb' })
    attributes: Record<string, any>;
}
