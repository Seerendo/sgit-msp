import { CreateDateColumn, PrimaryGeneratedColumn, UpdateDateColumn, VersionColumn } from 'typeorm';

/** Entidad base: UUID global invariable, marcas de tiempo y versión para control de concurrencia (RN-14). */
export abstract class AuditedEntity {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
    createdAt: Date;

    @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
    updatedAt: Date;

    @VersionColumn({ name: 'row_version', default: 1 })
    rowVersion: number;
}
