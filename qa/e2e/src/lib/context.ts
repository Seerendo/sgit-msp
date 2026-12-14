import type { ApiClient } from './api.ts';
import { Catalogs, type ContextDef, RUN } from './fixtures.ts';
import { ensureUsers, type QaSession } from './users.ts';

/** Estado compartido entre los casos (la suite recorre el ciclo de vida completo en orden). */
export interface Ctx extends QaSession {
    defs: Record<string, ContextDef>;
    catalogs: Catalogs;
    units: { msp: any; ot: any; a: any; b: any };
    state: Record<string, any>;
}

// Unidades nuevas en cada ejecución: cada corrida parte de un inventario vacío y no depende de la anterior.
const UNIT_A = { officialCode: `QA-${RUN}-A`, name: `[QA] Establecimiento E2E A ${RUN}` };
const UNIT_B = { officialCode: `QA-${RUN}-B`, name: `[QA] Establecimiento E2E B ${RUN}` };

async function ensureUnit(admin: ApiClient, parentId: string, def: { officialCode: string; name: string }) {
    const found = (await admin.get('/units', { page: 1, size: 20, search: def.officialCode })).data?.items?.find((u: any) => u.officialCode === def.officialCode);
    if (found) return found;
    const r = await admin.post('/units', { type: 'ESTABLECIMIENTO_SALUD', officialCode: def.officialCode, name: def.name, parentId });
    if (r.status >= 300) throw new Error(`No se pudo crear la unidad ${def.officialCode}: ${r.status} ${JSON.stringify(r.body)}`);
    return r.data;
}

/** Catálogos tecnológicos mínimos (el seed solo trae los institucionales). Los crea el registrador (RN-12). */
async function ensureTechCatalogs(reg: ApiClient, catalogs: Catalogs) {
    const ensure = async (code: string, name: string, parentItemId?: string) => {
        const items = await catalogs.items(code);
        const hit = items.find((i) => i.name === name && (parentItemId ? i.parentItemId === parentItemId : true));
        if (hit) return hit;
        const r = await reg.post(`/catalogs/${code}/items`, { name, ...(parentItemId ? { parentItemId } : {}) });
        if (r.status >= 300) throw new Error(`No se pudo crear ${code}/${name}: ${r.status} ${JSON.stringify(r.body)}`);
        catalogs.invalidate(code);
        return r.data;
    };
    const dell = await ensure('BRAND', 'QA Dell');
    await ensure('MODEL', 'QA PowerEdge R750', dell.id);
    const cisco = await ensure('BRAND', 'QA Cisco');
    await ensure('MODEL', 'QA Catalyst 9300', cisco.id);
    await ensure('CPU', 'QA Intel Xeon Silver 4314');
    await ensure('OPERATING_SYSTEM', 'QA Ubuntu Server 24.04');
    await ensure('SERVER_SERVICE', 'QA Servicio web');
}

export async function createContext(): Promise<Ctx> {
    const session = await ensureUsers();
    const admin = session.clients.admin;
    const defsList: ContextDef[] = (await admin.get('/inventories/contexts')).data;
    const defs = Object.fromEntries(defsList.map((d) => [d.context, d]));

    const all = (await admin.get('/units', { page: 1, size: 100 })).data.items as any[];
    const msp = all.find((u) => u.type === 'MSP');
    const ot = all.find((u) => u.type === 'OFICINA_TECNICA');
    if (!ot) throw new Error('No hay una Oficina Técnica (active SEED_DEMO_DATA o cree una)');
    const a = await ensureUnit(admin, ot.id, UNIT_A);
    const b = await ensureUnit(admin, ot.id, UNIT_B);

    // ADM-03: asignaciones explícitas (registradorDestino recibe la OT para verificar que no da acceso a sus hijas)
    const assign: [keyof typeof session.ids, string[]][] = [
        ['registrador', [a.id]],
        ['registradorDestino', [b.id, ot.id]],
        ['supervisor', [a.id, b.id]],
        ['consulta', [a.id]],
        ['consultaSinUnidades', []],
    ];
    for (const [role, unitIds] of assign) {
        const r = await admin.put(`/admin/users/${session.ids[role]}/units`, { unitIds });
        if (r.status >= 300) throw new Error(`ADM-03 asignación de ${role}: ${r.status} ${JSON.stringify(r.body)}`);
    }

    const catalogs = new Catalogs(admin);
    await ensureTechCatalogs(session.clients.registrador, catalogs);
    return { ...session, defs, catalogs, units: { msp, ot, a, b }, state: {} };
}
