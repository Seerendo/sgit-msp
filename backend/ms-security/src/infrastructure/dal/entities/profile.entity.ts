import { Column, Entity, OneToMany } from 'typeorm';
import { ORMAuditedColumns } from './audited-columns.entity';
import { ORMProfilePermission } from './profile-permission.entity';

/** Perfil de security.profile. */
@Entity({ schema: 'security', name: 'profile', synchronize: false })
export class ORMProfile extends ORMAuditedColumns {
    @Column({ name: 'code', type: 'varchar', length: 30 })
    code: string;

    @Column({ name: 'name', type: 'varchar', length: 100 })
    name: string;

    @Column({ name: 'description', type: 'varchar', length: 255, nullable: true })
    description: string | null;

    @Column({ name: 'active', type: 'boolean' })
    active: boolean;

    @OneToMany(() => ORMProfilePermission, (permission) => permission.profile, { cascade: ['insert'] })
    permissions?: ORMProfilePermission[];
}
