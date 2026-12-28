import { isIP } from 'node:net';
import type { ContextDefinition, FieldSpec } from '../constants/inventory-contexts';
import { EvaluationAnswer } from '../constants/inventory-status';
import type { CatalogItemRef } from '../interfaces/catalog-item.interface';
import type { Attributes } from '../interfaces/inventory.interface';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ANSWERS: readonly string[] = Object.values(EvaluationAnswer);

export interface FieldError {
    field: string;
    label?: string;
    cause: string;
}

export interface MissingField {
    field: string;
    label: string;
}

export const isEmpty = (value: unknown): boolean =>
    value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0);

const asText = (value: unknown): string =>
    typeof value === 'string' ? value : typeof value === 'number' || typeof value === 'boolean' ? String(value) : JSON.stringify(value);

// Valida tipos y formatos de los atributos, no la obligatoriedad: el borrador puede estar incompleto
export function sanitizeAttributes(definition: ContextDefinition, input: Attributes): { clean: Attributes; errors: FieldError[] } {
    const clean: Attributes = {};
    const errors: FieldError[] = [];
    for (const field of definition.fields) {
        let value = input[field.key];
        if (typeof value === 'string') value = value.trim(); // sin espacios extremos
        if (isEmpty(value)) continue;
        const fail = (cause: string): void => void errors.push({ field: field.key, label: field.label, cause });

        switch (field.type) {
            case 'text':
            case 'textarea':
            case 'internet-link':
                value = asText(value);
                if (field.maxLength && (value as string).length > field.maxLength) fail(`Máximo ${field.maxLength} caracteres`);
                break;
            case 'ip':
                if (!isIP(asText(value))) fail('Debe ser una dirección IPv4 o IPv6');
                break;
            case 'number':
            case 'integer': {
                const number = Number(value);
                if (!Number.isFinite(number)) fail('Debe ser numérico');
                else if (field.type === 'integer' && !Number.isInteger(number)) fail('Debe ser un número entero');
                else if (field.min !== undefined && (field.exclusiveMin ? number <= field.min : number < field.min))
                    fail(field.exclusiveMin ? 'Debe ser mayor que cero' : 'No puede ser negativo');
                value = number;
                break;
            }
            case 'date':
                if (Number.isNaN(Date.parse(asText(value)))) fail('Fecha inválida');
                else value = asText(value).slice(0, 10);
                break;
            case 'answer':
                if (!ANSWERS.includes(asText(value))) fail('Valor inválido (SI / NO / NA)');
                break;
            case 'catalog':
                if (!UUID.test(asText(value))) fail('Valor de catálogo inválido');
                break;
            case 'catalog-multi':
                if (!Array.isArray(value) || value.some((item) => !UUID.test(asText(item)))) fail('Valores de catálogo inválidos');
                else value = [...new Set(value)];
                break;
        }
        clean[field.key] = value;
    }
    return { clean, errors };
}

const idsOf = (field: FieldSpec, attributes: Attributes): string[] => {
    const value = attributes[field.key];
    return (Array.isArray(value) ? value : [value]).filter((id): id is string => typeof id === 'string' && id !== '');
};

// Los ids de catálogo deben existir, estar activos, pertenecer al catálogo del campo y respetar sus dependencias
export function validateCatalogRefs(definition: ContextDefinition, attributes: Attributes, items: Record<string, CatalogItemRef>): FieldError[] {
    const errors: FieldError[] = [];
    for (const field of definition.fields.filter((spec) => spec.catalog && !isEmpty(attributes[spec.key]))) {
        for (const id of idsOf(field, attributes)) {
            const item = items[id];
            if (!item || item.catalogCode !== String(field.catalog))
                errors.push({ field: field.key, label: field.label, cause: 'Valor no pertenece al catálogo' });
            else if (!item.active) errors.push({ field: field.key, label: field.label, cause: 'Valor de catálogo inactivo' });
            else if (field.filterBy && attributes[field.filterBy] && item.parentItemId !== attributes[field.filterBy]) {
                errors.push({ field: field.key, label: field.label, cause: 'No corresponde al valor seleccionado en el campo relacionado' });
            }
        }
    }
    return errors;
}

// Campos que referencian un enlace de Servicios de Internet: se validan contra la versión en curso
export const linkRefsOf = (definition: ContextDefinition, attributes: Attributes): { field: FieldSpec; value: string }[] =>
    definition.fields
        .filter((field) => field.type === 'internet-link' && !isEmpty(attributes[field.key]))
        .map((field) => ({ field, value: asText(attributes[field.key]) }));

export const catalogIdsOf = (definition: ContextDefinition, attributes: Attributes): string[] =>
    definition.fields.filter((field) => field.catalog).flatMap((field) => idsOf(field, attributes));

function conditionMet(field: FieldSpec, attributes: Attributes, names: Record<string, CatalogItemRef>): boolean {
    if (!field.condition) return true;
    const reference = attributes[field.condition.field];
    if (field.condition.filled) return !isEmpty(reference);
    if (field.condition.in) {
        // Catálogo: se compara por nombre; respuesta: por valor
        const value = typeof reference === 'string' ? (names[reference]?.name ?? reference) : reference;
        return typeof value === 'string' && field.condition.in.includes(value);
    }
    return true;
}

// Campos obligatorios aplicables (RN-07) y los que faltan
export function requiredStatus(
    definition: ContextDefinition,
    attributes: Attributes,
    names: Record<string, CatalogItemRef>,
): { total: number; missing: MissingField[] } {
    const applicable = definition.fields.filter(
        (field) => field.required === 'yes' || (field.required === 'cond' && field.condition && conditionMet(field, attributes, names)),
    );
    const missing = applicable.filter((field) => isEmpty(attributes[field.key]));
    return { total: applicable.length, missing: missing.map((field) => ({ field: field.key, label: field.label })) };
}
