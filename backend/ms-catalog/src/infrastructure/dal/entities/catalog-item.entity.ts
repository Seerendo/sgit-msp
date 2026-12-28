import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { ORMAuditedColumns } from './audited-columns.entity';
import { ORMCatalog } from './catalog.entity';

/** Valor de catálogo de catalog.catalog_item. No se borra si está referenciado (RN-13): se inactiva. */
@Entity({ schema: 'catalog', name: 'catalog_item', synchronize: false })
export class ORMCatalogItem extends ORMAuditedColumns {
    @Column({ name: 'catalog_id', type: 'uuid' })
    catalogId: string;

    @ManyToOne(() => ORMCatalog)
    @JoinColumn({ name: 'catalog_id' })
    catalog?: ORMCatalog;

    @Column({ name: 'name', type: 'varchar', length: 150 })
    name: string;

    @Column({ name: 'normalized_name', type: 'varchar', length: 150 })
    normalizedName: string;

    @Column({ name: 'parent_item_id', type: 'uuid', nullable: true })
    parentItemId: string | null;

    @Column({ name: 'sort', type: 'int' })
    sort: number;

    @Column({ name: 'active', type: 'boolean' })
    active: boolean;

    @Column({ name: 'created_by', type: 'uuid', nullable: true })
    createdBy: string | null;
}
