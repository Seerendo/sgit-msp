import { INVENTORY_CONTEXTS, InventoryContext } from '../constants/inventory-contexts';
import type { ContextDefinition } from '../constants/inventory-contexts';
import type { EvaluationAnswer } from '../constants/inventory-status';
import type { Attributes, VersionContent } from '../interfaces/inventory.interface';
import { asText } from './text';

interface DiffEntry {
    label: string;
    attributes: Attributes;
}

interface AnswerValue {
    answer: EvaluationAnswer;
    justification: string | null;
}

export interface ContextDiff {
    context: InventoryContext;
    title: string;
    changed: boolean;
    answers: { questionCode: string; label: string; from: AnswerValue | null; to: AnswerValue | null }[];
    notApplicable: {
        from: { notApplicable: boolean; justification: string | null };
        to: { notApplicable: boolean; justification: string | null };
    } | null;
    items: {
        added: { key: string; label: string; attributes: Attributes }[];
        removed: { key: string; label: string; attributes: Attributes }[];
        changed: { key: string; label: string; fields: { field: string; label: string; from: unknown; to: unknown }[] }[];
    };
    // Atributos cuyos ids de catálogo necesitan nombre para mostrarse
    labelSource: Attributes[];
}

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

// Clave estable de cada elemento: equipos por id invariable (RN-08), enlaces por identificación, agregados LAN por categoría + estado
function itemsOf(definition: ContextDefinition, content: VersionContent): Map<string, DiffEntry> {
    const map = new Map<string, DiffEntry>();
    if (definition.context === InventoryContext.RED_LAN) {
        for (const lan of content.lans) {
            const base = `${asText(lan.attributes.categoryId)}|${asText(lan.attributes.statusId)}`;
            let key = base;
            for (let ordinal = 2; map.has(key); ordinal++) key = `${base}#${ordinal}`;
            map.set(key, { label: 'Agregado LAN', attributes: lan.attributes });
        }
    } else if (definition.context === InventoryContext.SERVICIOS_INTERNET) {
        for (const link of content.links) map.set(link.linkIdentifier, { label: link.linkIdentifier, attributes: link.attributes });
    } else {
        for (const record of content.records.filter((item) => item.context === definition.context))
            map.set(record.equipmentId, { label: record.equipment.code, attributes: record.attributes });
    }
    return map;
}

/**
 * HIS-01 "Comparar": diferencias de una versión a otra por contexto. hiddenFields son los campos que no se comparan
 * ni se devuelven (sensibles sin permiso, RN-15).
 */
export function diffVersions(from: VersionContent, to: VersionContent, hiddenFields: (context: InventoryContext) => string[]): ContextDiff[] {
    return INVENTORY_CONTEXTS.map((definition) => {
        const hidden = new Set(hiddenFields(definition.context));
        const visible = (attributes: Attributes): Attributes => Object.fromEntries(Object.entries(attributes).filter(([key]) => !hidden.has(key)));
        const answerOf = (content: VersionContent, code: string): AnswerValue | null => {
            const answer = content.answers.find((item) => item.context === definition.context && item.questionCode === code);
            return answer ? { answer: answer.answer, justification: answer.justification } : null;
        };

        const answers = definition.questions
            .map((question) => ({
                questionCode: question.code,
                label: question.label,
                from: answerOf(from, question.code),
                to: answerOf(to, question.code),
            }))
            .filter((diff) => !same(diff.from, diff.to));

        const stateFrom = from.states.find((state) => state.context === definition.context);
        const stateTo = to.states.find((state) => state.context === definition.context);
        const notApplicable =
            !!stateFrom?.notApplicable === !!stateTo?.notApplicable && (stateFrom?.justification ?? null) === (stateTo?.justification ?? null)
                ? null
                : {
                      from: { notApplicable: !!stateFrom?.notApplicable, justification: stateFrom?.justification ?? null },
                      to: { notApplicable: !!stateTo?.notApplicable, justification: stateTo?.justification ?? null },
                  };

        const before = itemsOf(definition, from);
        const after = itemsOf(definition, to);
        const added = [...after.entries()]
            .filter(([key]) => !before.has(key))
            .map(([key, item]) => ({ key, label: item.label, attributes: visible(item.attributes) }));
        const removed = [...before.entries()]
            .filter(([key]) => !after.has(key))
            .map(([key, item]) => ({ key, label: item.label, attributes: visible(item.attributes) }));
        const changed = [...after.entries()].flatMap(([key, item]) => {
            const previous = before.get(key);
            if (!previous) return [];
            const fields = definition.fields
                .filter((field) => !hidden.has(field.key) && !same(previous.attributes[field.key], item.attributes[field.key]))
                .map((field) => ({
                    field: field.key,
                    label: field.label,
                    from: previous.attributes[field.key] ?? null,
                    to: item.attributes[field.key] ?? null,
                }));
            return fields.length ? [{ key, label: item.label, fields }] : [];
        });

        return {
            context: definition.context,
            title: definition.title,
            changed: answers.length > 0 || !!notApplicable || added.length > 0 || removed.length > 0 || changed.length > 0,
            answers,
            notApplicable,
            items: { added, removed, changed },
            labelSource: [
                ...added.map((item) => item.attributes),
                ...removed.map((item) => item.attributes),
                ...changed.flatMap((item) => item.fields.flatMap((field) => [{ [field.field]: field.from }, { [field.field]: field.to }])),
            ],
        };
    });
}
