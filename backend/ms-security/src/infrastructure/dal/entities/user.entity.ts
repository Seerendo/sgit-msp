import { Column, Entity, JoinColumn, ManyToOne, OneToMany } from 'typeorm';
import { ORMAuditedColumns } from './audited-columns.entity';
import { ORMProfile } from './profile.entity';
import { ORMUserUnit } from './user-unit.entity';

/** Usuario de security.user_account. */
@Entity({ schema: 'security', name: 'user_account', synchronize: false })
export class ORMUser extends ORMAuditedColumns {
    @Column({ name: 'username', type: 'varchar', length: 60 })
    username: string;

    @Column({ name: 'email', type: 'varchar', length: 150 })
    email: string;

    @Column({ name: 'full_name', type: 'varchar', length: 150 })
    fullName: string;

    @Column({ name: 'keycloak_id', type: 'uuid', nullable: true })
    keycloakId: string | null;

    @Column({ name: 'profile_id', type: 'uuid' })
    profileId: string;

    @ManyToOne(() => ORMProfile)
    @JoinColumn({ name: 'profile_id' })
    profile?: ORMProfile;

    @Column({ name: 'active', type: 'boolean' })
    active: boolean;

    @Column({ name: 'last_login_at', type: 'timestamptz', nullable: true })
    lastLoginAt: Date | null;

    @OneToMany(() => ORMUserUnit, (unit) => unit.user)
    units?: ORMUserUnit[];
}
