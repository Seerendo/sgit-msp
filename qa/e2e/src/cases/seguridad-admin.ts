import { config } from '../config.ts';
import { anonymous, ApiClient, eventually } from '../lib/api.ts';
import type { Ctx } from '../lib/context.ts';
import { RUN } from '../lib/fixtures.ts';
import { feedbackText, login, requestPasswordReset } from '../lib/keycloak.ts';
import { run } from '../lib/suite.ts';
import { strongPassword } from '../lib/users.ts';

const list = (r: any) => (r?.data?.items ?? r?.data ?? []) as any[];

export async function seguridadAdmin(c: Ctx) {
    const admin = c.clients.admin;
    // Usuario desechable de esta ejecución (alta, cambio de contraseña, desactivación).
    const temp = { username: `qa-temp-${RUN.toLowerCase()}`, email: `qa-temp-${RUN.toLowerCase()}@sgit.test`, password: strongPassword(), temporary: strongPassword() };
    let tempId = '';

    await run('SEG-01', 'Inicio de sesión', async (t) => {
        for (const role of ['admin', 'supervisor', 'registrador', 'consulta'] as const) {
            const me = await c.clients[role].get('/auth/me');
            t.expect(me.status === 200 && me.data?.username === c.users[role].username, `login OIDC+PKCE y /auth/me como ${role}`, me.body);
        }
        const wrong = await login(c.users.consulta.username, 'Incorrecta.123!');
        const ghost = await login(`no-existe-${RUN}`, 'Incorrecta.123!');
        t.expect(!wrong.tokens && !ghost.tokens, 'credenciales inválidas no entregan token');
        const m1 = feedbackText(wrong.page ?? '');
        const m2 = feedbackText(ghost.page ?? '');
        t.expect(!!m1 && m1 === m2, `mensaje genérico idéntico para usuario inexistente y contraseña errada ("${m1}")`, { m1, m2 });
        t.expect(!/Incorrecta\.123!/.test(wrong.page ?? ''), 'la página de error no devuelve la contraseña escrita');
        t.expect((await anonymous('GET', '/auth/me')) === 401, 'API sin token → 401');
        const forged = await fetch(`${config.apiUrl}/auth/me`, { headers: { authorization: `Bearer ${c.clients.consulta.accessToken.slice(0, -4)}AAAA` } });
        t.expect(forged.status === 401, 'token con firma alterada → 401', forged.status);
        const session = await c.clients.consulta.post('/auth/session');
        t.expect(session.status < 300, 'registro de sesión (último acceso) en SGIT', session.body);
    });

    await run('ADM-01', 'Gestión de usuarios', async (t) => {
        const weak = await admin.post('/admin/users', { username: temp.username, fullName: 'QA Temporal', email: temp.email, profileId: c.profileIds.CONSULTA, password: 'debil' });
        t.expect(weak.status === 400, 'rechaza contraseña que no cumple la política', weak.body);
        const created = await admin.post('/admin/users', {
            username: temp.username,
            fullName: 'QA Temporal',
            email: temp.email,
            profileId: c.profileIds.CONSULTA,
            password: temp.temporary,
        });
        t.expect(created.status === 201 || created.status === 200, 'alta de usuario (crea identidad en Keycloak)', created.body);
        tempId = created.data?.id;
        const dup = await admin.post('/admin/users', { username: temp.username, fullName: 'Otro', email: `x${temp.email}`, profileId: c.profileIds.CONSULTA, password: strongPassword() });
        t.expect(dup.status === 409, 'usuario único (duplicado → 409)', dup.body);
        const badMail = await admin.post('/admin/users', { username: `qa-x-${RUN}`.toLowerCase(), fullName: 'X', email: 'no-es-correo', profileId: c.profileIds.CONSULTA, password: strongPassword() });
        t.expect(badMail.status === 400, 'valida formato de correo', badMail.body);
        const detail = await admin.get(`/admin/users/${tempId}`);
        t.expect(detail.data?.identityLinked === true && detail.data?.active === true, 'usuario activo y vinculado a la identidad', detail.body);
        const denied = await c.clients.registrador.get('/admin/users');
        t.expect(denied.status === 403, 'un registrador no administra usuarios (403)', denied.status);
    });

    await run('SEG-03', 'Cambiar contraseña (primer ingreso y política)', async (t) => {
        const first = await login(temp.username, temp.temporary);
        t.expect(first.requiredPasswordUpdate && !first.tokens, 'la contraseña asignada es temporal: exige cambio al primer ingreso');
        const weak = await login(temp.username, temp.temporary, 'abc12345');
        t.expect(!weak.tokens, 'rechaza nueva contraseña débil (política de Keycloak)', feedbackText(weak.page ?? ''));
        const same = await login(temp.username, temp.temporary, temp.temporary);
        t.expect(!same.tokens, 'no permite reutilizar la contraseña actual (historial)', feedbackText(same.page ?? ''));
        const ok = await login(temp.username, temp.temporary, temp.password);
        t.expect(!!ok.tokens, 'cambio de contraseña válido y acceso concedido');
        const old = await login(temp.username, temp.temporary);
        t.expect(!old.tokens, 'la contraseña anterior deja de funcionar');
        t.brecha('cambio voluntario: lo gestiona Keycloak (acción UPDATE_PASSWORD); la verificación de contraseña actual y la revocación de otras sesiones dependen de la política del realm, no se exponen en SGIT');
    });

    await run('SEG-02', 'Recuperar contraseña', async (t) => {
        const before = Date.now();
        const page = await requestPasswordReset(temp.email);
        const msg = feedbackText(page);
        t.expect(/correo|email|instrucciones|instructions/i.test(msg), `confirma el envío sin revelar datos ("${msg}")`, msg);
        const ghostPage = await requestPasswordReset(`no-existe-${RUN}@sgit.test`);
        t.expect(feedbackText(ghostPage) === msg, 'misma respuesta para un correo inexistente (no enumera usuarios)', feedbackText(ghostPage));
        let mail: any;
        for (let i = 0; i < 10 && !mail; i++) {
            await new Promise((r) => setTimeout(r, 1000));
            const res = await fetch(`${config.mailpitUrl}/api/v1/search?query=${encodeURIComponent(`to:${temp.email}`)}`);
            mail = res.ok ? (await res.json()).messages?.find((m: any) => new Date(m.Created).getTime() >= before - 5000) : undefined;
        }
        t.expect(!!mail, 'se envía el correo de recuperación (Mailpit)');
        if (mail) {
            const body = await (await fetch(`${config.mailpitUrl}/api/v1/message/${mail.ID}`)).json();
            const text: string = body.Text ?? '';
            t.expect(/action-token\?key=/.test(text), 'el correo contiene un enlace con token de acción');
            t.expect(/30 minut|minutes|expira|expire/i.test(text), 'el correo indica la caducidad del enlace', text.slice(0, 300));
        }
        t.brecha('"canal institucional verificado": en desarrollo el SMTP es Mailpit; falta configurar el SMTP institucional');
    });

    await run('ADM-02', 'Perfiles y permisos', async (t) => {
        const profiles = await admin.get('/admin/profiles');
        const consulta = list(profiles).find((p: any) => p.code === 'CONSULTA');
        t.expect(!!consulta, 'lista perfiles con sus permisos', profiles.body);
        const catalog = await admin.get('/admin/permissions');
        t.expect(catalog.status === 200, 'catálogo de permisos por módulo y acción', catalog.status);
        const original: string[] = consulta?.permissions ?? [];
        const bogus = await admin.put(`/admin/profiles/${consulta.id}/permissions`, { permissions: [...original, 'NO_EXISTE:view'] });
        t.expect(bogus.status === 400, 'rechaza permisos inexistentes', bogus.body);
        const without = original.filter((p) => p !== 'REPORT:export');
        const save = await admin.put(`/admin/profiles/${consulta.id}/permissions`, { permissions: without });
        t.expect(save.status < 300, 'guarda permisos (quita REPORT:export a Consulta)', save.body);
        try {
            const fresh = await ApiClient.as(c.users.consulta.username, c.users.consulta.password);
            const exp = await fresh.post('/reports/export', {});
            t.expect(exp.status === 403, 'denegado por defecto: sin el permiso la exportación responde 403', exp.status);
        } finally {
            const back = await admin.put(`/admin/profiles/${consulta.id}/permissions`, { permissions: original });
            t.expect(back.status < 300, 'restaura la matriz original', back.body);
        }
        const fresh = await ApiClient.as(c.users.consulta.username, c.users.consulta.password);
        t.expect((await fresh.post('/reports/export', {})).status === 200, 'con el permiso restaurado vuelve a exportar');
        const adminSelf = await admin.get('/auth/me');
        t.expect(!adminSelf.data?.permissions?.includes('REVIEW:approve'), 'separación de funciones: el administrador no aprueba inventarios por defecto');
        t.brecha('permisos por campo: solo existe el permiso "sensible" (INVENTORY/REPORT:sensitive), no una matriz campo a campo');
    });

    await run('ADM-03', 'Asignar dependencias', async (t) => {
        const units = await admin.get(`/admin/users/${c.ids.registrador}/units`);
        const ids = list(units).map((u: any) => u.id ?? u.unitId ?? u);
        t.expect(ids.length === 1 && ids.includes(c.units.a.id), 'asignación explícita guardada (registrador → unidad A)', units.body);
        const multi = await admin.get(`/admin/users/${c.ids.supervisor}/units`);
        t.expect(list(multi).length === 2, 'asignación múltiple (supervisor → A y B)', multi.body);
        const dest = c.clients.registradorDestino;
        const childOfOt = await dest.get(`/inventories/${c.units.a.id}`);
        t.expect(childOfOt.status === 403, 'asignar una Oficina Técnica no concede acceso implícito a sus establecimientos', childOfOt.status);
        const none = await c.clients.consultaSinUnidades.get(`/inventories/${c.units.a.id}`);
        t.expect(none.status === 403, 'usuario sin asignaciones no accede a ninguna unidad', none.status);
        const bad = await admin.put(`/admin/users/${c.ids.consultaSinUnidades}/units`, { unitIds: ['00000000-0000-4000-8000-000000000000'] });
        t.expect(bad.status === 400 || bad.status === 404, 'rechaza unidades inexistentes', bad.body);
        await admin.put(`/admin/users/${c.ids.consultaSinUnidades}/units`, { unitIds: [] });
    });

    await run('ORG-01', 'Seleccionar unidad', async (t) => {
        const reg = c.clients.registrador;
        const mine = await reg.get('/units', { page: 1, size: 50, onlyAssigned: true });
        const ids = list(mine).map((u: any) => u.id);
        t.expect(ids.length === 1 && ids[0] === c.units.a.id, 'filtra por asignaciones (solo la unidad A)', mine.body);
        const roots = await reg.get('/units/roots');
        t.expect(roots.status === 200 && list(roots).some((u: any) => u.type === 'MSP'), 'navega la jerarquía desde la raíz', roots.body);
        const children = await reg.get(`/units/${c.units.ot.id}/children`);
        t.expect(list(children).some((u: any) => u.id === c.units.a.id), 'lista hijos de la Oficina Técnica', children.body);
        const pc = list(roots).find((u: any) => u.type === 'PLANTA_CENTRAL') ?? list(await reg.get('/units', { page: 1, size: 50, type: 'PLANTA_CENTRAL' }))[0];
        t.expect(!!pc && pc.parentId !== undefined, 'Planta Central existe sin depender de una provincia', pc);
        const badParent = await admin.post('/units', { type: 'ESTABLECIMIENTO_SALUD', officialCode: `QA-BAD-${RUN}`, name: 'Jerarquía inválida', parentId: c.units.msp.id });
        t.expect(badParent.status === 400, 'valida la jerarquía (establecimiento directamente bajo MSP → 400)', badParent.body);
        const dup = await admin.post('/units', { type: 'ESTABLECIMIENTO_SALUD', officialCode: c.units.a.officialCode, name: 'Duplicada', parentId: c.units.ot.id });
        t.expect(dup.status === 409, 'código oficial (unicódigo) único', dup.body);
        const typology = await c.catalogs.items('HEALTH_FACILITY_TYPOLOGY');
        t.expect(typology.length > 0, 'catálogo de tipologías de establecimiento disponible', typology.length);
        t.brecha('no se carga el catálogo oficial de unidades (unicódigos MSP); solo unidades demo/creadas a mano');
    });

    await run('INI-01', 'Inicio / indicadores', async (t) => {
        const reg = await c.clients.registrador.get('/inventories/dashboard');
        t.expect(reg.status === 200, 'tablero disponible', reg.body);
        const none = await c.clients.consultaSinUnidades.get('/inventories/dashboard');
        const counts = Object.values(none.data?.inventoriesByStatus ?? {}).reduce((a: number, b: any) => a + Number(b), 0);
        t.expect(none.status === 200 && counts === 0 && (none.data?.units ?? 0) === 0, 'sin unidades asignadas no ve cifras', none.body);
        const foreign = await c.clients.registrador.get('/inventories/dashboard', { unitId: c.units.b.id });
        t.expect(foreign.status === 403, 'no puede pedir indicadores de una unidad no asignada', foreign.status);
        const demo = await c.clients.registrador.get('/inventories/dashboard');
        t.expect(!JSON.stringify(demo.body).includes('[DEMO]'), 'no mezcla unidades de demostración en los indicadores del registrador');
    });

    await run('ADM-05', 'Configurar contextos', async (t) => {
        const cfg = await admin.get('/admin/contexts-config');
        t.expect(cfg.status === 200, 'matriz tipo de unidad × contexto', cfg.status);
        const { rv } = await import('../lib/inventory.ts');
        await rv(c.clients.registrador, c.units.a.id);
        const before = (await c.clients.registrador.get(`/inventories/${c.units.a.id}`)).data;
        const off = await admin.put('/admin/contexts-config', { unitType: 'ESTABLECIMIENTO_SALUD', context: 'RED_LAN', enabled: false });
        t.expect(off.status < 300, 'deshabilita RED_LAN para establecimientos', off.body);
        try {
            const after = (await c.clients.registrador.get(`/inventories/${c.units.a.id}`)).data;
            t.expect(!after.enabledContexts.includes('RED_LAN'), 'el contexto deshabilitado desaparece del inventario');
            const lan = after.progress?.contexts?.find((x: any) => x.context === 'RED_LAN');
            t.expect(!lan || lan.enabled === false, 'no cuenta en el avance');
            t.expect(after.progress?.required <= before.progress?.required, 'el total obligatorio no aumenta', { before: before.progress?.required, after: after.progress?.required });
        } finally {
            const on = await admin.put('/admin/contexts-config', { unitType: 'ESTABLECIMIENTO_SALUD', context: 'RED_LAN', enabled: true });
            t.expect(on.status < 300, 'vuelve a habilitarlo', on.body);
        }
        const restored = (await c.clients.registrador.get(`/inventories/${c.units.a.id}`)).data;
        t.expect(restored.enabledContexts.includes('RED_LAN'), 'al rehabilitar conserva el contexto y su información');
    });

    return { temp, tempId: () => tempId };
}

/** ADM-01 (desactivación) al final, para no interferir con los otros casos. */
export async function desactivarUsuario(c: Ctx, temp: { username: string; password: string }, tempId: string) {
    await run('ADM-01b', 'Desactivar usuario sin borrar historial', async (t) => {
        const client = await ApiClient.as(temp.username, temp.password);
        const off = await c.clients.admin.patch(`/admin/users/${tempId}`, { active: false });
        t.expect(off.status < 300, 'desactiva el usuario', off.body);
        const relogin = await login(temp.username, temp.password);
        t.expect(!relogin.tokens, 'un usuario inactivo no puede iniciar sesión');
        const api = await client.get('/auth/me');
        t.expect(api.status === 401 || api.status === 403, 'su token vigente deja de servir en la API', api.status);
        const still = await c.clients.admin.get(`/admin/users/${tempId}`);
        t.expect(still.status === 200 && still.data?.active === false, 'el registro se conserva (no se borra)', still.body);
        const audit = await eventually(() => c.clients.admin.get('/audit/events', { entityId: tempId, page: 1, size: 20 }), (r) => list(r).length >= 2);
        t.expect(list(audit).length >= 2, 'el historial del usuario sigue en auditoría', audit.body);
    });
}
