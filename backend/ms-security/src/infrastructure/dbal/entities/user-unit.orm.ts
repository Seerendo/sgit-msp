import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique } from 'typeorm';

import { UserORM } from './user.orm';

/** Asignación explícita de unidades organizacionales (ADM-03). unitId referencia organization.org_unit por UUID. */
@Entity({ schema: 'security', name: 'user_unit' })
@Unique(['userId', 'unitId'])
export class UserUnitORM {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ name: 'user_id', type: 'uuid' })
    userId: string;

    @Column({ name: 'unit_id', type: 'uuid' })
    unitId: string;

    @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
    createdAt: Date;

    @ManyToOne(() => UserORM, (u) => u.units, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'user_id' })
    user: UserORM;
}
