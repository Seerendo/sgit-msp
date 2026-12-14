import { Column, Entity, Index, PrimaryGeneratedColumn, Unique } from 'typeorm';

/** Enlace de Internet (varios por unidad; identificación única por unidad). */
@Entity({ schema: 'inventory', name: 'internet_link' })
@Unique(['versionId', 'linkIdentifier'])
export class InternetLinkORM {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Index()
    @Column({ name: 'version_id', type: 'uuid' })
    versionId: string;

    @Column({ name: 'link_identifier', type: 'varchar', length: 100 })
    linkIdentifier: string;

    @Column({ type: 'jsonb' })
    attributes: Record<string, any>;
}
