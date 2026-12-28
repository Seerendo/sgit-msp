import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { ORMUser } from './user.entity';

/** Unidad asignada a un usuario de security.user_unit. unitId referencia organization.org_unit por UUID. */
@Entity({ schema: 'security', name: 'user_unit', synchronize: false })
export class ORMUserUnit {
    @PrimaryGeneratedColumn('uuid', { name: 'id' })
    id: string;

    @Column({ name: 'user_id', type: 'uuid' })
    userId: string;

    @Column({ name: 'unit_id', type: 'uuid' })
    unitId: string;

    @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
    createdAt: Date;

    @ManyToOne(() => ORMUser, (user) => user.units, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'user_id' })
    user?: ORMUser;
}
