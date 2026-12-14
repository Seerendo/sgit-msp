import { Column, Entity, PrimaryGeneratedColumn, Unique, UpdateDateColumn } from 'typeorm';

import { EvaluationAnswer, InventoryContext } from 'lib/shared/constants';

/** Respuesta de evaluación general por unidad y versión (Sí / No / No aplica). */
@Entity({ schema: 'inventory', name: 'evaluation_answer' })
@Unique(['versionId', 'questionCode'])
export class EvaluationAnswerORM {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ name: 'version_id', type: 'uuid' })
    versionId: string;

    @Column({ type: 'enum', enum: InventoryContext, enumName: 'inventory_context' })
    context: InventoryContext;

    @Column({ name: 'question_code', type: 'varchar', length: 5 })
    questionCode: string;

    @Column({ type: 'enum', enum: EvaluationAnswer, enumName: 'evaluation_answer_value' })
    answer: EvaluationAnswer;

    @Column({ type: 'varchar', length: 500, nullable: true })
    justification: string | null;

    @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
    updatedAt: Date;
}
