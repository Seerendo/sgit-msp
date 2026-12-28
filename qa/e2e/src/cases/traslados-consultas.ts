import { config } from '../lib/../config.ts';
import { eventually } from '../lib/api.ts';
import type { Ctx } from '../lib/context.ts';
import { code, RUN } from '../lib/fixtures.ts';
import { addEquipment, rv, summary } from '../lib/inventory.ts';
import { run } from '../lib/suite.ts';

const list = (r: any) => (r?.data?.items ?? r?.data ?? []) as any[];
const today = () => new Date().toISOString().slice(0, 10);

export async function traslados(c: Ctx) {
    const reg = c.clients.registrador;
    const dest = c.clients.registradorDestino;
    const A = c.units.a.id;
    const B = c.units.b.id;
    const reason = (await c.catalogs.first('TRANSFER_REASON')).id;
    let transferId = '';
    let equipmentId = '';

    await run('TRA-01', 'Solicitud de traslado', async (t) => {
        await rv(reg, A);
        const add = await addEquipment(c, reg, A, 'EQUIPOS_USUARIO_FINAL', 'TRA-1');
        equipmentId = add.data?.created?.[0]?.equipmentId;
        const found = await reg.get(`/inventories/${A}/equipment/search`, { code: code('TRA-1') });
        t.expect(found.status === 200 && JSON.stringify(found.body).includes(equipmentId), 'busca el equipo por código (origen solo lectura)', found.body);
        const same = await reg.post('/transfers', { equipmentId, destinationUnitId: A, transferDate: today(), reasonId: reason });
        t.expect(same.status === 400, 'destino distinto del origen', same.body);
        const badReason = await reg.post('/transfers', { equipmentId, destinationUnitId: B, transferDate: today(), reasonId: (await c.catalogs.first('OWNER')).id });
        t.expect(badReason.status === 400, 'motivo del catálogo de traslados', badReason.body);
        const collision = await reg.post('/transfers', { equipmentId: c.state.serverEquipmentId, destinationUnitId: B, transferDate: today(), reasonId: reason });
        t.expect(collision.status === 409, 'RN-10: código ocupado en el destino → 409', collision.body);
        const foreign = await dest.post('/transfers', { equipmentId, destinationUnitId: B, transferDate: today(), reasonId: reason });
        t.expect(foreign.status === 403, 'solo desde una unidad asignada', foreign.status);
        const ok = await reg.post('/transfers', { equipmentId, destinationUnitId: B, transferDate: today(), reasonId: reason, notes: 'Reasignación QA' });
        t.expect(ok.status < 300 && ok.data?.status === 'SOLICITADO', 'solicita el traslado', ok.body);
        transferId = ok.data?.id;
        const twice = await reg.post('/transfers', { equipmentId, destinationUnitId: B, transferDate: today(), reasonId: reason });
        t.expect(twice.status === 409, 'sin traslados pendientes duplicados', twice.body);
        const out = await reg.get('/transfers', { direction: 'out', status: 'SOLICITADO' });
        t.expect(list(out).some((x: any) => x.id === transferId), 'aparece en salientes', out.body);
    });

    await run('TRA-02', 'Recepción de equipo', async (t) => {
        const inbox = await dest.get('/transfers', { direction: 'in', status: 'SOLICITADO' });
        t.expect(list(inbox).some((x: any) => x.id === transferId), 'la unidad destino ve la solicitud', inbox.body);
        const wrong = await reg.post(`/transfers/${transferId}/receive`, {});
        t.expect(wrong.status === 403, 'solo el usuario autorizado del destino recibe', wrong.status);
        const ok = await dest.post(`/transfers/${transferId}/receive`, { notes: 'Recibido conforme' });
        t.expect(ok.status < 300, 'confirma la recepción', ok.body);
        const inB = await dest.get(`/inventories/${B}/equipment/search`, { code: code('TRA-1') });
        t.expect(JSON.stringify(inB.body).includes(equipmentId), 'RN-10: el equipo conserva su ID en el destino', inB.body);
        const inA = await reg.get(`/inventories/${A}/equipment/search`, { code: code('TRA-1') });
        t.expect(!JSON.stringify(inA.body).includes(equipmentId), 'deja de estar en el origen', inA.body);
        const again = await dest.post(`/transfers/${transferId}/receive`, {});
        t.expect(again.status === 409, 'no se recibe dos veces', again.status);
        const hist = await eventually(() => c.clients.admin.get('/audit/events', { entityId: equipmentId, page: 1, size: 50 }), (r) => list(r).length >= 2);
        t.expect(list(hist).length >= 2, 'RN-10: conserva el historial del equipo', hist.body);
        const owner = await c.clients.admin.get(`/inventories/${B}/equipment/search`, { code: code('TRA-1') });
        t.expect(JSON.stringify(owner.body).includes('ownerId'), 'conserva el propietario', owner.body);
        // cancelación
        const add = await addEquipment(c, reg, A, 'EQUIPOS_USUARIO_FINAL', 'TRA-2');
        const t2 = await reg.post('/transfers', { equipmentId: add.data?.created?.[0]?.equipmentId, destinationUnitId: B, transferDate: today(), reasonId: reason });
        const cancel = await reg.post(`/transfers/${t2.data?.id}/cancel`);
        t.expect(cancel.status < 300 && cancel.data?.status === 'CANCELADO', 'el solicitante puede cancelar una solicitud pendiente', cancel.body);
    });
}

export async function consultas(c: Ctx) {
    const A = c.units.a.id;

    await run('CON-01', 'Consulta de inventarios', async (t) => {
        const r = await c.clients.consulta.get('/reports/search', { page: 1, size: 100, version: 'current' });
        const units = new Set(list(r).map((x: any) => x.unitId ?? x.unit?.id));
        t.expect(r.status === 200 && units.size === 1 && units.has(A), 'filtra por asignación (solo unidad A)', [...units]);
        const none = await c.clients.consultaSinUnidades.get('/reports/search', { page: 1, size: 10 });
        t.expect(list(none).length === 0, 'sin asignaciones no obtiene resultados', none.body);
        const ctx = await c.clients.consulta.get('/reports/search', { page: 1, size: 100, context: 'SERVIDORES' });
        t.expect(list(ctx).every((x: any) => x.context === 'SERVIDORES'), 'filtro por contexto', list(ctx).slice(0, 2));
        const status = (await c.catalogs.first('EQUIPMENT_STATUS')).id;
        const st = await c.clients.consulta.get('/reports/search', { page: 1, size: 100, statusId: status });
        t.expect(st.status === 200, 'filtro por estado', st.status);
        const draft = await c.clients.consulta.get('/reports/search', { page: 1, size: 100, version: 'draft' });
        t.expect(draft.status === 200, 'vigente / borrador', draft.status);
        const forced = await c.clients.consulta.get('/reports/search', { page: 1, size: 10, unitIds: [c.units.b.id] });
        t.expect(list(forced).length === 0 || forced.status === 403, 'no puede forzar unidades ajenas por parámetro', forced.body);
        const today = new Date().toLocaleDateString('en-CA');
        const hist = await c.clients.consulta.get('/reports/search', { page: 1, size: 1, version: 'history', asOf: today });
        const cur = await c.clients.consulta.get('/reports/search', { page: 1, size: 1, version: 'current' });
        t.expect(hist.status === 200 && hist.data?.totalCount === cur.data?.totalCount, 'historial a hoy = versión aprobada vigente', { hist: hist.data?.totalCount, cur: cur.data?.totalCount });
        const before = await c.clients.consulta.get('/reports/search', { page: 1, size: 1, version: 'history', asOf: '2000-01-01' });
        t.expect(before.status === 200 && before.data?.totalCount === 0, 'historial antes de cualquier aprobación: sin resultados', before.data?.totalCount);
        const noDate = await c.clients.consulta.get('/reports/search', { page: 1, size: 1, version: 'history' });
        t.expect(noDate.status === 400, 'historial exige fecha de corte', noDate.status);
    });

    await run('REP-01', 'Reportes y exportación', async (t) => {
        const exp = await c.clients.consulta.post('/reports/export', { context: 'FIREWALL' });
        t.expect(exp.status === 200 && !!exp.data?.contentBase64, 'genera Excel', exp.status);
        const xlsx = Buffer.from(exp.data?.contentBase64 ?? '', 'base64');
        t.expect(xlsx.subarray(0, 2).toString() === 'PK', 'el archivo es .xlsx válido');
        t.expect(!xlsx.toString('latin1').includes('190.1.2.3'), 'exporta solo campos permitidos (sin sensibles)');
        const sens = await c.clients.admin.post('/reports/export', { context: 'FIREWALL', includeSensitive: true });
        t.expect(sens.status === 200, 'exportación sensible con permiso', sens.status);
        const ev = await eventually(() => c.clients.admin.get('/audit/events', { action: 'REPORT_EXPORTED_SENSITIVE', page: 1, size: 5 }), (r) => list(r).length > 0);
        t.expect(list(ev).some((e: any) => e.actorUsername === c.users.admin.username), 'registra la exportación sensible en auditoría', ev.body);
        const byOt = await c.clients.admin.get('/reports/search', { page: 1, size: 100, territoryUnitId: c.units.ot.id });
        t.expect(byOt.status === 200 && list(byOt).some((x: any) => x.unit?.id === A), 'territorio: incluye las unidades dependientes de la Oficina Técnica', byOt.status);
        const byA = await c.clients.admin.get('/reports/search', { page: 1, size: 100, territoryUnitId: A });
        t.expect(list(byA).length > 0 && list(byA).every((x: any) => x.unit?.id === A), 'territorio: limita a la unidad indicada', list(byA).length);
        const foreign = await c.clients.consulta.get('/reports/search', { page: 1, size: 10, territoryUnitId: c.units.b.id });
        t.expect(list(foreign).length === 0, 'territorio: no amplía el alcance asignado', list(foreign).length);
        const terrExp = await c.clients.admin.post('/reports/export', { territoryUnitId: c.units.ot.id, version: 'history', asOf: new Date().toLocaleDateString('en-CA') });
        t.expect(terrExp.status === 200, 'exporta con territorio y versión histórica', terrExp.status);
        t.brecha('formatos de exportación distintos de Excel no implementados');
    });

    await run('AUD-01', 'Auditoría', async (t) => {
        const denied = await c.clients.registrador.get('/audit/events');
        t.expect(denied.status === 403, 'solo perfiles autorizados', denied.status);
        const actions = await c.clients.supervisor.get('/audit/actions');
        t.expect(list(actions).length > 5, 'catálogo de acciones para filtrar', actions.body);
        const from = new Date(Date.now() - 3600_000).toISOString();
        const ev = await c.clients.supervisor.get('/audit/events', { actor: c.users.registrador.username, from, to: new Date().toISOString(), page: 1, size: 100 });
        const items = list(ev);
        const inRange = items.every((e: any) => new Date(e.occurredAt).getTime() >= new Date(from).getTime());
        t.expect(items.length > 0 && inRange && items.every((e: any) => e.actorUsername.includes(c.users.registrador.username)), 'filtra por usuario (texto) y rango de fechas', items.slice(0, 2));
        const sample = items.find((e: any) => e.action === 'EQUIPMENT_UPDATED') ?? items[0];
        t.expect(!!sample && ['actorUsername', 'action', 'entity', 'entityId', 'occurredAt', 'unitId'].every((k) => k in sample), 'registra actor, fecha, unidad, objeto y acción', sample);
        t.expect(items.some((e: any) => e.before && e.after), 'guarda valor anterior y nuevo', items.slice(0, 2));
        const all = await c.clients.admin.get('/audit/events', { page: 1, size: 500, from });
        const dump = JSON.stringify(all.body);
        const secrets = [c.users.registrador.password, c.users.admin.password, 'contentBase64'].filter((s) => dump.includes(s));
        t.expect(secrets.length === 0, 'excluye secretos (contraseñas, archivos)', secrets.length);
        const users = list(all).filter((e: any) => /USER/.test(e.action));
        t.expect(users.every((e: any) => !JSON.stringify(e).toLowerCase().includes('"password"')), 'altas/cambios de usuario sin contraseña en el detalle');
        const login = list(actions).some((a: any) => /LOGIN/i.test(a.code ?? a.action ?? a));
        if (!login) t.brecha('eventos de inicio de sesión de Keycloak no se integran en AUD-01 (solo el registro de sesión SGIT)');
    });

    await run('ADM-04', 'Gestión de catálogos', async (t) => {
        const reg = c.clients.registrador;
        const inst = await reg.post('/catalogs/OWNER/items', { name: `QA Propietario ${RUN}` });
        t.expect(inst.status === 403, 'RN-12: catálogos institucionales solo por administrador', inst.body);
        const req = await reg.post('/catalogs/requests', { catalogCode: 'OWNER', proposedValue: `QA Propietario ${RUN}`, reason: 'Nueva entidad' });
        t.expect(req.status < 300, 'el registrador solicita un valor institucional', req.body);
        const pending = await c.clients.admin.get('/catalogs/requests', { status: 'PENDIENTE' });
        t.expect(list(pending).some((x: any) => x.id === req.data?.id), 'el administrador ve la solicitud pendiente', pending.body);
        const resolve = await c.clients.admin.patch(`/catalogs/requests/${req.data?.id}`, { approve: true, resolution: 'Aprobado QA' });
        t.expect(resolve.status < 300, 'resuelve la solicitud', resolve.body);
        c.catalogs.invalidate('OWNER');
        t.expect((await c.catalogs.items('OWNER')).some((i) => i.name === `QA Propietario ${RUN}`), 'el valor aprobado queda en el catálogo');
        const tech = await reg.post('/catalogs/CPU/items', { name: `QA CPU ${RUN}` });
        t.expect(tech.status < 300, 'tecnológicos editables por el registrador', tech.body);
        const dup = await reg.post('/catalogs/CPU/items', { name: `qa cpu ${RUN}` });
        t.expect(dup.status === 409, 'control de duplicidad (sin distinguir mayúsculas)', dup.body);
        const off = await reg.patch(`/catalogs/items/${tech.data?.id}`, { active: false });
        t.expect(off.status < 300, 'RN-13: se inactiva en lugar de borrar', off.body);
        const ev = await eventually(() => c.clients.admin.get('/audit/events', { entityId: tech.data?.id, page: 1, size: 10 }), (r) => list(r).length >= 2);
        t.expect(list(ev).length >= 2, 'cambios de catálogo auditados (alta + inactivación)', list(ev).map((e: any) => e.action));
    });

    await run('RN-13', 'Sin borrado físico', async (t) => {
        const routes = [
            `/inventories/${A}/equipment/${c.state.serverEquipmentId}`,
            `/catalogs/items/${(await c.catalogs.first('CPU')).id}`,
            `/admin/users/${c.ids.consulta}`,
            `/units/${A}`,
        ];
        for (const path of routes) {
            const r = await c.clients.admin.request('DELETE', path);
            t.expect(r.status === 404 || r.status === 405, `no existe DELETE ${path.split('/').slice(0, 3).join('/')}…`, r.status);
        }
        const baja = (await c.catalogs.items('EQUIPMENT_STATUS')).find((i) => /baja/i.test(i.name));
        t.expect(!!baja, 'la baja es un estado del equipo (conserva historial)', (await c.catalogs.items('EQUIPMENT_STATUS')).map((i) => i.name));
    });

    await run('RN-05', 'Publicación sin aprobación (configurable)', async (t) => {
        const cfg = await c.clients.admin.get('/admin/contexts-config');
        t.expect(cfg.status === 200, 'configuración disponible');
        t.brecha('no hay parámetro para publicar sin revisión: toda versión requiere aprobación del supervisor');
    });

    await run('SEC-04', 'Criterios de seguridad (§04)', async (t) => {
        const cors = await fetch(`${config.apiUrl}/health`, { method: 'OPTIONS', headers: { origin: 'http://evil.test', 'access-control-request-method': 'GET' } });
        t.expect(cors.headers.get('access-control-allow-origin') !== 'http://evil.test' && cors.headers.get('access-control-allow-origin') !== '*', 'CORS restringido al frontend');
        // Con la entrada única (proxy) el frontend comparte origen con la API y no necesita CORS;
        // en desarrollo, con cada pieza en su puerto, APP_CORS debe permitir el frontend.
        const sameOrigin = new URL(config.apiUrl).origin === new URL(config.frontendUrl).origin;
        const okCors = await fetch(`${config.apiUrl}/health`, { method: 'OPTIONS', headers: { origin: config.frontendUrl, 'access-control-request-method': 'GET' } });
        t.expect(sameOrigin || okCors.headers.get('access-control-allow-origin') === config.frontendUrl, sameOrigin ? 'frontend y API en el mismo origen (sin CORS)' : 'CORS permite el frontend');
        const health = await fetch(`${config.apiUrl}/health`);
        const h = Object.fromEntries(health.headers);
        t.expect(!h['x-powered-by'], 'no expone x-powered-by', h);
        const err = await c.clients.registrador.get(`/inventories/not-a-uuid`);
        t.expect(err.status === 400 && !JSON.stringify(err.body).match(/at \w+ \(|node_modules|stack/), 'errores sin trazas internas', err.body);
        const sum = await summary(c.clients.registrador, A);
        t.expect(!!sum, 'acceso a datos siempre filtrado por usuario autenticado');
        const kc = await fetch(`${config.keycloakUrl}/realms/${config.realm}/.well-known/openid-configuration`);
        t.expect(kc.ok, 'proveedor OIDC disponible');
        t.brecha('HTTPS, SMTP institucional y despliegue productivo fuera del alcance del entorno local');
    });
}
