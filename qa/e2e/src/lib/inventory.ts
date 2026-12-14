import type { ApiClient } from './api.ts';
import type { Ctx } from './context.ts';
import { allYes, buildAttributes } from './fixtures.ts';

/** Resumen INV-00 de una unidad. */
export async function summary(api: ApiClient, unitId: string) {
    const r = await api.get(`/inventories/${unitId}`);
    if (r.status !== 200) throw new Error(`INV-00 ${unitId}: ${r.status} ${JSON.stringify(r.body)}`);
    return r.data;
}

/** rowVersion actual del borrador (abre uno si no existe). */
export async function rv(api: ApiClient, unitId: string): Promise<number> {
    const s = await summary(api, unitId);
    if (s.draft) return s.draft.rowVersion;
    const r = await api.post(`/inventories/${unitId}/draft`);
    if (r.status >= 300) throw new Error(`Abrir borrador: ${r.status} ${JSON.stringify(r.body)}`);
    return r.data.rowVersion;
}

/**
 * Deja la unidad con un borrador editable: si quedó pendiente de revisión de una ejecución anterior,
 * el supervisor lo devuelve (así la suite se puede repetir).
 */
export async function ensureEditable(c: Ctx, unitId: string) {
    const s = await summary(c.clients.registrador, unitId);
    if (s.draft?.status === 'PENDIENTE_REVISION') {
        await c.clients.supervisor.post(`/reviews/${s.draft.id}/return`, { observations: [{ observation: 'Reinicio de la suite E2E' }] });
    }
    return rv(c.clients.registrador, unitId);
}

export async function addEquipment(c: Ctx, api: ApiClient, unitId: string, context: string, suffix: string, overrides: Record<string, any> = {}) {
    const attributes = await buildAttributes(c.defs[context], c.catalogs, suffix, overrides);
    return api.post(`/inventories/${unitId}/equipment`, { context, attributes, rowVersion: await rv(api, unitId) });
}

export async function saveEvaluation(api: ApiClient, unitId: string, context: string, body: Record<string, any>) {
    return api.put(`/inventories/${unitId}/contexts/${context}/evaluation`, { rowVersion: await rv(api, unitId), ...body });
}

export async function items(api: ApiClient, unitId: string, context: string, version?: string) {
    return api.get(`/inventories/${unitId}/contexts/${context}/items`, version ? { version } : undefined);
}

/** Completa todos los contextos habilitados de la unidad para que el inventario pueda enviarse. */
export async function completeInventory(c: Ctx, unitId: string, suffix: string) {
    const reg = c.clients.registrador;
    const s = await summary(reg, unitId);
    for (const ctxProgress of s.progress?.contexts ?? []) {
        if (!ctxProgress.enabled || ctxProgress.progress === 100) continue;
        const def = c.defs[ctxProgress.context];
        if (def.questions?.length) await saveEvaluation(reg, unitId, def.context, { answers: allYes(def) });
        if (def.kind.includes('aggregate')) {
            const agg = await buildAttributes(def, c.catalogs, `${suffix}-LAN`);
            await reg.put(`/inventories/${unitId}/lan`, { aggregates: [agg], rowVersion: await rv(reg, unitId) });
        } else if (def.kind.includes('links')) {
            const attributes = await buildAttributes(def, c.catalogs, `${suffix}-ENL`);
            await reg.post(`/inventories/${unitId}/internet-links`, { attributes, rowVersion: await rv(reg, unitId) });
        } else if (def.kind.includes('equipment')) {
            const ov = def.context === 'FIREWALL' ? { publicIp: undefined, technicalOwner: undefined, contact: undefined } : {};
            const r = await addEquipment(c, reg, unitId, def.context, `${suffix}-${def.screen}`, ov);
            if (r.status >= 300) throw new Error(`Completar ${def.context}: ${r.status} ${JSON.stringify(r.body)}`);
        }
    }
    return summary(reg, unitId);
}
