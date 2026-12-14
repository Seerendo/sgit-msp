import { randomBytes } from 'node:crypto';

import type { ApiClient } from './api.ts';

/** Identificador corto de la ejecución: hace únicos los códigos de inventario y enlaces que se crean. */
export const RUN = `${new Date().toISOString().slice(2, 10).replace(/-/g, '')}${randomBytes(2).toString('hex')}`.toUpperCase();
export const code = (suffix: string) => `QA-${RUN}-${suffix}`;

export interface CatalogItem {
    id: string;
    name: string;
    parentItemId: string | null;
    active: boolean;
}

/** Caché de catálogos (lectura con el administrador). */
export class Catalogs {
    private readonly cache = new Map<string, CatalogItem[]>();
    private readonly api: ApiClient;
    constructor(api: ApiClient) {
        this.api = api;
    }

    async items(code: string): Promise<CatalogItem[]> {
        if (!this.cache.has(code)) {
            const r = await this.api.get(`/catalogs/${code}/items`);
            this.cache.set(code, (r.data?.items ?? r.data ?? []) as CatalogItem[]);
        }
        return this.cache.get(code)!;
    }

    async byName(code: string, name: string): Promise<CatalogItem> {
        const item = (await this.items(code)).find((i) => i.name.toLowerCase() === name.toLowerCase());
        if (!item) throw new Error(`Catálogo ${code} sin el valor "${name}"`);
        return item;
    }

    async first(code: string): Promise<CatalogItem> {
        const item = (await this.items(code)).find((i) => i.active);
        if (!item) throw new Error(`Catálogo ${code} vacío`);
        return item;
    }

    invalidate(code: string) {
        this.cache.delete(code);
    }
}

export interface FieldSpec {
    key: string;
    type: string;
    required: 'yes' | 'no' | 'cond';
    catalog?: string;
    sensitive?: boolean;
    unique?: boolean;
    condition?: { field: string; in?: string[]; filled?: boolean };
}

export interface ContextDef {
    context: string;
    screen: string;
    kind: string;
    questions?: { code: string; text: string }[];
    fields?: FieldSpec[];
}

/**
 * Construye atributos válidos para un contexto a partir de su definición (la misma que usa el frontend):
 * catálogos con su primer valor activo, modelo filtrado por marca, números > 0 y textos únicos.
 */
export async function buildAttributes(def: ContextDef, catalogs: Catalogs, codeSuffix: string, overrides: Record<string, any> = {}) {
    const attrs: Record<string, any> = {};
    for (const f of def.fields ?? []) {
        if (f.key in overrides) continue;
        switch (f.type) {
            case 'catalog':
                if (f.catalog === 'MODEL') break; // se resuelve después según la marca
                if (f.catalog === 'SERVER_TYPE') attrs[f.key] = (await catalogs.byName('SERVER_TYPE', 'Físico')).id;
                else if (f.catalog === 'LICENSE_STATUS') attrs[f.key] = (await catalogs.byName('LICENSE_STATUS', 'Vigente')).id;
                else attrs[f.key] = (await catalogs.first(f.catalog!)).id;
                break;
            case 'catalog-multi':
                attrs[f.key] = [(await catalogs.first(f.catalog!)).id];
                break;
            case 'number':
                attrs[f.key] = 16;
                break;
            case 'integer':
                attrs[f.key] = 24;
                break;
            case 'answer':
                attrs[f.key] = 'SI';
                break;
            case 'date':
                attrs[f.key] = '2027-12-31';
                break;
            case 'ip':
                attrs[f.key] = '200.10.20.30';
                break;
            case 'textarea':
                attrs[f.key] = 'Registro de prueba E2E';
                break;
            default:
                if (f.key === 'internetLinkId') break;
                attrs[f.key] = f.key === 'code' || f.unique ? code(codeSuffix) : f.sensitive ? `dato-sensible-${codeSuffix}` : `QA ${f.key} ${codeSuffix}`;
        }
    }
    Object.assign(attrs, overrides);
    if ((def.fields ?? []).some((f) => f.catalog === 'MODEL') && !('modelId' in overrides)) {
        const models = await catalogs.items('MODEL');
        const model = models.find((m) => m.active && m.parentItemId === attrs.brandId) ?? null;
        if (!model) throw new Error('No hay un modelo para la primera marca');
        attrs.modelId = model.id;
    }
    return attrs;
}

/** Respuesta Sí a todas las preguntas de un contexto de evaluación. */
export const allYes = (def: ContextDef) => (def.questions ?? []).map((q) => ({ questionCode: q.code, answer: 'SI' }));
