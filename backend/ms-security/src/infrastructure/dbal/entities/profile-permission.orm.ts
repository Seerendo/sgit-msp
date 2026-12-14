import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique } from 'typeorm';

import { ProfileORM } from './profile.orm';

@Entity({ schema: 'security', name: 'profile_permission' })
@Unique(['profileId', 'permission'])
export class ProfilePermissionORM {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ name: 'profile_id', type: 'uuid' })
    profileId: string;

    /** Clave "MODULO:accion" (ver PERMISSION_CATALOG). */
    @Column({ type: 'varchar', length: 60 })
    permission: string;

    @ManyToOne(() => ProfileORM, (p) => p.permissions, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'profile_id' })
    profile: ProfileORM;
}
