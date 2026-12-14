import { isIP } from 'net';

import { ContextDefinition, EvaluationAnswer, FieldSpec } from 'lib/shared/constants';

import { CatalogItemRef } from '../../infrastructure/proxies/catalog.proxy';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const isEmpty = (v: any) => v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);

export interface FieldError {
    field: string;
    label?: string;
    cause: string;
}

/** Valida tipos/formatos de los atributos enviados (no obligatoriedad: el borrador puede estar incompleto). */
export function sanitizeAttributes(def: ContextDefinition, input: Record<string, any>): { clean: Record<string, any>; errors: FieldError[] } {
    const clean: Record<string, any> = {};
    const errors: FieldError[] = [];
    for (const f of def.fields) {
        let value = input?.[f.key];
        if (typeof value === 'string') value = value.trim(); // "sin espacios extremos"
        if (isEmpty(value)) continue;
        const err = (cause: string) => errors.push({ field: f.key, label: f.label, cause });

        switch (f.type) {
            case 'text':
            case 'textarea':
            case 'internet-link':
                value = String(value);
                if (f.maxLength && value.length > f.maxLength) err(`Máximo ${f.maxLength} caracteres`);
                break;
            case 'ip':
                if (!isIP(String(value))) err('Debe ser una dirección IPv4 o IPv6');
                break;
            case 'number':
            case 'integer': {
                const n = Number(value);
                if (!Number.isFinite(n)) err('Debe ser numérico');
                else if (f.type === 'integer' && !Number.isInteger(n)) err('Debe ser un número entero');
                else if (f.min !== undefined && (f.exclusiveMin ? n <= f.min : n < f.min))
                    err(f.exclusiveMin ? 'Debe ser mayor que cero' : 'No puede ser negativo');
                value = n;
                break;
            }
            case 'date':
                if (Number.isNaN(Date.parse(value))) err('Fecha inválida');
                else value = String(value).slice(0, 10);
                break;
            case 'answer':
                if (!Object.values(EvaluationAnswer).includes(value)) err('Valor inválido (SI / NO / NA)');
                break;
            case 'catalog':
                if (!UUID.test(String(value))) err('Valor de catálogo inválido');
                break;
            case 'catalog-multi':
                if (!Array.isArray(value) || value.some((v) => !UUID.test(String(v)))) err('Valores de catálogo inválidos');
                else value = [...new Set(value)];
                break;
        }
        clean[f.key] = value;
    }
    return { clean, errors };
}

/** Verifica que los IDs de catálogo existan, estén activos, sean del catálogo correcto y respeten dependencias. */
export function validateCatalogRefs(def: ContextDefinition, attrs: Record<string, any>, items: Record<string, CatalogItemRef>): FieldError[] {
    const errors: FieldError[] = [];
    for (const f of def.fields.filter((x) => x.catalog && !isEmpty(attrs[x.key]))) {
        const ids: string[] = f.type === 'catalog-multi' ? attrs[f.key] : [attrs[f.key]];
        for (const id of ids) {
            const item = items[id];
            if (!item || item.catalogCode !== f.catalog) errors.push({ field: f.key, label: f.label, cause: 'Valor no pertenece al catálogo' });
            else if (!item.active) errors.push({ field: f.key, label: f.label, cause: 'Valor de catálogo inactivo' });
            else if (f.filterBy && attrs[f.filterBy] && item.parentItemId !== attrs[f.filterBy]) {
                errors.push({ field: f.key, label: f.label, cause: 'No corresponde al valor seleccionado en el campo relacionado' });
            }
        }
    }
    return errors;
}

/** Campos que referencian un enlace de Servicios de Internet (se validan contra la versión en curso). */
export const linkRefsOf = (def: ContextDefinition, attrs: Record<string, any>) =>
    def.fields.filter((f) => f.type === 'internet-link' && !isEmpty(attrs?.[f.key])).map((f) => ({ field: f, value: String(attrs[f.key]) }));

export function catalogIdsOf(def: ContextDefinition, attrs: Record<string, any>): string[] {
    return def.fields
        .filter((f) => f.catalog)
        .flatMap((f) => (Array.isArray(attrs?.[f.key]) ? attrs[f.key] : [attrs?.[f.key]]))
        .filter(Boolean);
}

function conditionMet(f: FieldSpec, attrs: Record<string, any>, names: Record<string, CatalogItemRef>): boolean {
    if (!f.condition) return true;
    const ref = attrs[f.condition.field];
    if (f.condition.filled) return !isEmpty(ref);
    if (f.condition.in) {
        const value = names[ref]?.name ?? ref; // catálogo: compara por nombre; respuesta: por valor
        return f.condition.in.includes(value);
    }
    return true;
}

/** Campos obligatorios aplicables (RN-07) y los que faltan. */
export function requiredStatus(def: ContextDefinition, attrs: Record<string, any>, names: Record<string, CatalogItemRef>) {
    const applicable = def.fields.filter((f) => f.required === 'yes' || (f.required === 'cond' && f.condition && conditionMet(f, attrs, names)));
    const missing = applicable.filter((f) => isEmpty(attrs?.[f.key]));
    return { total: applicable.length, missing: missing.map((f) => ({ field: f.key, label: f.label })) };
}
