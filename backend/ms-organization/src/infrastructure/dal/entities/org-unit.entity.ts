import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { UnitType } from '../../../domain/constants/unit-types';
import { ORMAuditedColumns } from './audited-columns.entity';

/** Unidad organizacional de organization.org_unit. */
@Entity({ schema: 'organization', name: 'org_unit', synchronize: false })
export class ORMOrgUnit extends ORMAuditedColumns {
    @Column({ name: 'type', type: 'enum', enum: UnitType, enumName: 'unit_type' })
    type: UnitType;

    @Column({ name: 'official_code', type: 'varchar', length: 30 })
    officialCode: string;

    @Column({ name: 'name', type: 'varchar', length: 200 })
    name: string;

    @Column({ name: 'typology_id', type: 'uuid', nullable: true })
    typologyId: string | null;

    @Column({ name: 'parent_id', type: 'uuid', nullable: true })
    parentId: string | null;

    @ManyToOne(() => ORMOrgUnit, { nullable: true })
    @JoinColumn({ name: 'parent_id' })
    parent?: ORMOrgUnit | null;

    @Column({ name: 'path', type: 'varchar', length: 1000 })
    path: string;

    @Column({ name: 'active', type: 'boolean' })
    active: boolean;

    @Column({ name: 'is_demo', type: 'boolean' })
    isDemo: boolean;
}
