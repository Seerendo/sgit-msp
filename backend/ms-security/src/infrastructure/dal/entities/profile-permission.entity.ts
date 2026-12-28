import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { ORMProfile } from './profile.entity';

/** Permiso concedido a un perfil de security.profile_permission. */
@Entity({ schema: 'security', name: 'profile_permission', synchronize: false })
export class ORMProfilePermission {
    @PrimaryGeneratedColumn('uuid', { name: 'id' })
    id: string;

    @Column({ name: 'profile_id', type: 'uuid' })
    profileId: string;

    // Clave "MODULO:accion" del catálogo de permisos
    @Column({ name: 'permission', type: 'varchar', length: 60 })
    permission: string;

    @ManyToOne(() => ORMProfile, (profile) => profile.permissions, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'profile_id' })
    profile?: ORMProfile;
}
