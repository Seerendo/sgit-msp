import { Column, Entity, JoinColumn, ManyToOne, OneToMany } from 'typeorm';

import { AuditedEntity } from 'lib/shared/base-class';

import { ProfileORM } from './profile.orm';
import { UserUnitORM } from './user-unit.orm';

/**
 * Usuario de SGIT. La identidad y las credenciales viven en Keycloak (realm "sgit");
 * aquí se guardan el perfil, el estado y las unidades asignadas (ADM-01/03).
 */
@Entity({ schema: 'security', name: 'user_account' })
export class UserORM extends AuditedEntity {
    @Column({ type: 'varchar', length: 60, unique: true })
    username: string;

    @Column({ type: 'varchar', length: 150, unique: true })
    email: string;

    @Column({ name: 'full_name', type: 'varchar', length: 150 })
    fullName: string;

    /** Id del usuario en Keycloak (claim "sub" del token). Se vincula al crear el usuario o en su primer ingreso. */
    @Column({ name: 'keycloak_id', type: 'uuid', unique: true, nullable: true })
    keycloakId: string | null;

    @Column({ name: 'profile_id', type: 'uuid' })
    profileId: string;

    @ManyToOne(() => ProfileORM, { eager: false })
    @JoinColumn({ name: 'profile_id' })
    profile: ProfileORM;

    @Column({ type: 'boolean', default: true })
    active: boolean;

    @Column({ name: 'last_login_at', type: 'timestamptz', nullable: true })
    lastLoginAt: Date | null;

    @OneToMany(() => UserUnitORM, (u) => u.user)
    units: UserUnitORM[];
}
