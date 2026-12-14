import { Column, Entity, Index, JoinColumn, ManyToOne, OneToMany, Unique } from 'typeorm';

import { AuditedEntity } from 'lib/shared/base-class';
import { UnitType } from 'lib/shared/constants';

/** Unidad organizacional (PDF §02: ID, tipo, código oficial, nombre, padre, activo). */
@Entity({ schema: 'organization', name: 'org_unit' })
@Unique(['type', 'officialCode'])
export class OrgUnitORM extends AuditedEntity {
    @Column({ type: 'enum', enum: UnitType, enumName: 'unit_type' })
    type: UnitType;

    /** Código oficial (unicódigo para establecimientos; código de OT/Dirección). Se conserva como texto. */
    @Column({ name: 'official_code', type: 'varchar', length: 30 })
    officialCode: string;

    @Index()
    @Column({ type: 'varchar', length: 200 })
    name: string;

    /** Tipología del establecimiento (catálogo institucional HEALTH_FACILITY_TYPOLOGY). */
    @Column({ name: 'typology_id', type: 'uuid', nullable: true })
    typologyId: string | null;

    @Column({ name: 'parent_id', type: 'uuid', nullable: true })
    parentId: string | null;

    @ManyToOne(() => OrgUnitORM, (u) => u.children, { nullable: true })
    @JoinColumn({ name: 'parent_id' })
    parent: OrgUnitORM;

    @OneToMany(() => OrgUnitORM, (u) => u.parent)
    children: OrgUnitORM[];

    /** Ruta materializada de IDs ancestros ("/id1/id2/") para filtrar jerarquía. */
    @Index()
    @Column({ type: 'varchar', length: 1000, default: '/' })
    path: string;

    @Column({ type: 'boolean', default: true })
    active: boolean;

    /** Datos de demostración (no institucionales). */
    @Column({ name: 'is_demo', type: 'boolean', default: false })
    isDemo: boolean;
}
