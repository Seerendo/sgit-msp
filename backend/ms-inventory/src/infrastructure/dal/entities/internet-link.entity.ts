import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import type { Attributes } from '../../../domain/interfaces/inventory.interface';

/** Enlace de Internet de inventory.internet_link. Identificación única por versión. */
@Entity({ schema: 'inventory', name: 'internet_link', synchronize: false })
export class ORMInternetLink {
    @PrimaryGeneratedColumn('uuid', { name: 'id' })
    id: string;

    @Column({ name: 'version_id', type: 'uuid' })
    versionId: string;

    @Column({ name: 'link_identifier', type: 'varchar', length: 100 })
    linkIdentifier: string;

    @Column({ name: 'attributes', type: 'jsonb' })
    attributes: Attributes;
}
