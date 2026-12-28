import { Column, Entity } from 'typeorm';
import { CatalogKind } from '../../../domain/constants/catalog-kinds';
import { ORMAuditedColumns } from './audited-columns.entity';

/** Catálogo de catalog.catalog. */
@Entity({ schema: 'catalog', name: 'catalog', synchronize: false })
export class ORMCatalog extends ORMAuditedColumns {
    @Column({ name: 'code', type: 'varchar', length: 50 })
    code: string;

    @Column({ name: 'name', type: 'varchar', length: 120 })
    name: string;

    @Column({ name: 'kind', type: 'enum', enum: CatalogKind, enumName: 'catalog_kind' })
    kind: CatalogKind;

    @Column({ name: 'parent_catalog_code', type: 'varchar', length: 50, nullable: true })
    parentCatalogCode: string | null;
}
