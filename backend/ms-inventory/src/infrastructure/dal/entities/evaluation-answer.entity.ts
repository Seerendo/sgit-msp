import { Column, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { InventoryContext } from '../../../domain/constants/inventory-contexts';
import { EvaluationAnswer } from '../../../domain/constants/inventory-status';

/** Respuesta de evaluación por versión de inventory.evaluation_answer. Única por (versión, pregunta). */
@Entity({ schema: 'inventory', name: 'evaluation_answer', synchronize: false })
export class ORMEvaluationAnswer {
    @PrimaryGeneratedColumn('uuid', { name: 'id' })
    id: string;

    @Column({ name: 'version_id', type: 'uuid' })
    versionId: string;

    @Column({ name: 'context', type: 'enum', enum: InventoryContext, enumName: 'inventory_context' })
    context: InventoryContext;

    @Column({ name: 'question_code', type: 'varchar', length: 5 })
    questionCode: string;

    @Column({ name: 'answer', type: 'enum', enum: EvaluationAnswer, enumName: 'evaluation_answer_value' })
    answer: EvaluationAnswer;

    @Column({ name: 'justification', type: 'varchar', length: 500, nullable: true })
    justification: string | null;

    @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
    updatedAt: Date;
}
