import { Column, Entity, OneToMany } from 'typeorm';

import { AuditedEntity } from 'lib/shared/base-class';

import { ProfilePermissionORM } from './profile-permission.orm';

@Entity({ schema: 'security', name: 'profile' })
export class ProfileORM extends AuditedEntity {
    @Column({ type: 'varchar', length: 30, unique: true })
    code: string;

    @Column({ type: 'varchar', length: 100 })
    name: string;

    @Column({ type: 'varchar', length: 255, nullable: true })
    description: string;

    @Column({ type: 'boolean', default: true })
    active: boolean;

    @OneToMany(() => ProfilePermissionORM, (p) => p.profile, { cascade: true })
    permissions: ProfilePermissionORM[];
}
