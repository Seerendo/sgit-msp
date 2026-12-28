import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import type { Attributes } from '../../../domain/interfaces/inventory.interface';

/** Agregado LAN de inventory.lan_aggregate. */
@Entity({ schema: 'inventory', name: 'lan_aggregate', synchronize: false })
export class ORMLanAggregate {
    @PrimaryGeneratedColumn('uuid', { name: 'id' })
    id: string;

    @Column({ name: 'version_id', type: 'uuid' })
    versionId: string;

    @Column({ name: 'attributes', type: 'jsonb' })
    attributes: Attributes;
}
