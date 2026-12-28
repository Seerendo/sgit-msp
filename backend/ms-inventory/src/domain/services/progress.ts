import { INVENTORY_CONTEXTS, InventoryContext } from '../constants/inventory-contexts';
import type { ContextDefinition } from '../constants/inventory-contexts';
import { EvaluationAnswer } from '../constants/inventory-status';
import type { CatalogItemRef } from '../interfaces/catalog-item.interface';
import type { Attributes, VersionContent } from '../interfaces/inventory.interface';
import { catalogIdsOf, requiredStatus } from './attributes';
import { round2 } from './text';

interface ContextProgress {
    context: InventoryContext;
    title: string;
    screen: string;
    enabled: boolean;
    required: number;
    completed: number;
    progress: number;
    records: number;
    notApplicable: boolean;
    pending: string[];
}

export interface InventoryProgress {
    progress: number;
    required: number;
    completed: number;
    contexts: ContextProgress[];
}

interface LabeledRow {
    attributes: Attributes;
    label: string;
}

// Registros del contexto: agregados LAN, enlaces o equipos
function rowsOf(definition: ContextDefinition, content: VersionContent): LabeledRow[] {
    if (definition.context === InventoryContext.RED_LAN)
        return content.lans.map((lan, index) => ({ attributes: lan.attributes, label: `Registro LAN ${index + 1}` }));
    if (definition.context === InventoryContext.SERVICIOS_INTERNET)
        return content.links.map((link) => ({ attributes: link.attributes, label: `Enlace ${link.linkIdentifier}` }));
    if (!definition.fields.length) return [];
    return content.records
        .filter((record) => record.context === definition.context)
        .map((record) => ({ attributes: record.attributes, label: `Equipo ${record.equipment.code}` }));
}

// Ids de catálogo de todos los registros: sus nombres deciden los obligatorios condicionales
export const progressCatalogIds = (content: VersionContent): string[] =>
    INVENTORY_CONTEXTS.flatMap((definition) => rowsOf(definition, content).flatMap((row) => catalogIdsOf(definition, row.attributes)));

const percent = (completed: number, required: number, empty: number): number => (required ? round2((completed / required) * 100) : empty);

/** RN-07: avance = obligatorios aplicables completos / total obligatorio aplicable, con la lista de pendientes. */
export function computeProgress(
    content: VersionContent,
    enabledContexts: InventoryContext[],
    names: Record<string, CatalogItemRef>,
): InventoryProgress {
    const contexts = INVENTORY_CONTEXTS.map((definition): ContextProgress => {
        const state = content.states.find((item) => item.context === definition.context);
        const pending: string[] = [];
        let required = 0;
        let completed = 0;

        for (const question of definition.questions) {
            required++;
            const answer = content.answers.find((item) => item.questionCode === question.code);
            if (answer && (answer.answer !== EvaluationAnswer.NA || answer.justification)) completed++;
            else pending.push(answer ? `${question.code}: falta justificación de "No aplica"` : `${question.code}: ${question.label}`);
        }

        const rows = rowsOf(definition, content);
        const gate = definition.equipmentEnabledWhen;
        const equipmentDisabled = !!gate && content.answers.find((item) => item.questionCode === gate.question)?.answer !== gate.answer;
        if (definition.fields.length > 0 && !equipmentDisabled) {
            if (!rows.length) {
                // Contexto de registros sin elementos: requiere la declaración "No aplica" justificada
                required++;
                if (state?.notApplicable && state.justification) completed++;
                else pending.push('Registre al menos un elemento o declare "No aplica" con justificación');
            }
            for (const row of rows) {
                const status = requiredStatus(definition, row.attributes, names);
                required += status.total;
                completed += status.total - status.missing.length;
                if (status.missing.length) pending.push(`${row.label}: ${status.missing.map((missing) => missing.label).join(', ')}`);
            }
        }

        return {
            context: definition.context,
            title: definition.title,
            screen: definition.screen,
            enabled: enabledContexts.includes(definition.context),
            required,
            completed,
            progress: percent(completed, required, 100),
            records: rows.length,
            notApplicable: !!state?.notApplicable,
            pending,
        };
    });

    const active = contexts.filter((context) => context.enabled);
    const required = active.reduce((sum, context) => sum + context.required, 0);
    const completed = active.reduce((sum, context) => sum + context.completed, 0);
    return { progress: percent(completed, required, 0), required, completed, contexts };
}
