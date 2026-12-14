import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';

import { AuditedEntity } from 'lib/shared/base-class';

import { CatalogORM } from './catalog.orm';

/** Valor de catálogo. No se borra físicamente si está referenciado (RN-13): se inactiva. */
@Entity({ schema: 'catalog', name: 'catalog_item' })
@Index(['catalogId', 'normalizedName', 'parentItemId'], { unique: true })
export class CatalogItemORM extends AuditedEntity {
    @Column({ name: 'catalog_id', type: 'uuid' })
    catalogId: string;

    @ManyToOne(() => CatalogORM, (c) => c.items)
    @JoinColumn({ name: 'catalog_id' })
    catalog: CatalogORM;

    @Column({ type: 'varchar', length: 150 })
    name: string;

    /** Nombre normalizado (minúsculas, sin tildes ni espacios extremos) para control de duplicidad. */
    @Column({ name: 'normalized_name', type: 'varchar', length: 150 })
    normalizedName: string;

    @Column({ name: 'parent_item_id', type: 'uuid', nullable: true })
    parentItemId: string | null;

    @Column({ type: 'int', default: 0 })
    sort: number;

    @Column({ type: 'boolean', default: true })
    active: boolean;

    @Column({ name: 'created_by', type: 'uuid', nullable: true })
    createdBy: string | null;
}
