import { Column, Entity, OneToMany } from 'typeorm';

import { AuditedEntity } from 'lib/shared/base-class';
import { CatalogKind } from 'lib/shared/constants';

import { CatalogItemORM } from './catalog-item.orm';

@Entity({ schema: 'catalog', name: 'catalog' })
export class CatalogORM extends AuditedEntity {
    @Column({ type: 'varchar', length: 50, unique: true })
    code: string;

    @Column({ type: 'varchar', length: 120 })
    name: string;

    @Column({ type: 'enum', enum: CatalogKind, enumName: 'catalog_kind' })
    kind: CatalogKind;

    /** Catálogo padre para listas dependientes (ej.: MODEL depende de BRAND). */
    @Column({ name: 'parent_catalog_code', type: 'varchar', length: 50, nullable: true })
    parentCatalogCode: string | null;

    @OneToMany(() => CatalogItemORM, (i) => i.catalog)
    items: CatalogItemORM[];
}
