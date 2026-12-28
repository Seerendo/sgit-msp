import { CreateDateColumn, PrimaryGeneratedColumn, UpdateDateColumn, VersionColumn } from 'typeorm';

/** Columnas comunes: UUID global invariable, marcas de tiempo y versión para el control de concurrencia (RN-14). */
export abstract class ORMAuditedColumns {
    @PrimaryGeneratedColumn('uuid', { name: 'id' })
    id: string;

    @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
    createdAt: Date;

    @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
    updatedAt: Date;

    @VersionColumn({ name: 'row_version', type: 'int' })
    rowVersion: number;
}
