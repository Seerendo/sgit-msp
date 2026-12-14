import ExcelJS from 'exceljs';

import type { Ctx } from '../lib/context.ts';
import { allYes, buildAttributes, code } from '../lib/fixtures.ts';
import { eventually } from '../lib/api.ts';
import { addEquipment, completeInventory, ensureEditable, items, rv, saveEvaluation, summary } from '../lib/inventory.ts';
import { run } from '../lib/suite.ts';

const list = (r: any) => (r?.data?.items ?? r?.data ?? []) as any[];

/**
 * Campos obligatorios condicionales: el borrador admite guardar incompleto (RN-07), pero el registro queda
 * como pendiente y bloquea el envío. Comprueba que aparezca pendiente y lo corrige con PATCH.
 */
async function pendingThenFix(c: Ctx, unitId: string, context: string, created: any, fix: Record<string, any>, text: string, t: any) {
    const reg = c.clients.registrador;
    const codeSaved = created.data?.created?.[0]?.code;
    const p = (await summary(reg, unitId)).progress.contexts.find((x: any) => x.context === context);
    t.expect(created.status < 300 && p.pending.some((x: string) => x.includes(codeSaved)), `${text}: queda pendiente y bloquea el envío`, { status: created.status, pending: p?.pending });
    const fixed = await reg.patch(`/inventories/${unitId}/equipment/${created.data?.created?.[0]?.id}`, { attributes: fix, rowVersion: await rv(reg, unitId) });
    const p2 = (await summary(reg, unitId)).progress.contexts.find((x: any) => x.context === context);
    t.expect(fixed.status < 300 && !p2.pending.some((x: string) => x.includes(codeSaved)), `${text}: al completarlo deja de estar pendiente`, fixed.body);
}

export async function inventario(c: Ctx) {
    const reg = c.clients.registrador;
    const sup = c.clients.supervisor;
    const A = c.units.a.id;
    await ensureEditable(c, A);

    await run('INV-00', 'Resumen de inventario', async (t) => {
        const s = await summary(reg, A);
        t.expect(s.enabledContexts?.length === 8, 'muestra los contextos habilitados', s.enabledContexts);
        t.expect(s.draft?.status === 'EN_EDICION' || s.draft?.status === 'OBSERVADO', 'borrador editable', s.draft?.status);
        t.expect(Array.isArray(s.progress?.contexts) && s.progress.contexts.every((x: any) => Array.isArray(x.pending)), 'pendientes por contexto');
        t.expect('current' in s, 'expone la última versión aprobada (o null)');
        const sub = await reg.post(`/inventories/${A}/submit`, { rowVersion: await rv(reg, A) });
        if (s.progress?.progress < 100) t.expect(sub.status === 422 && Array.isArray(sub.body?.data), 'bloquea el envío incompleto y lista lo pendiente', sub.body);
        const ro = await c.clients.consulta.post(`/inventories/${A}/draft`);
        t.expect(ro.status === 403, 'perfil Consulta solo lectura (no abre borrador)', ro.status);
        const roView = await c.clients.consulta.get(`/inventories/${A}`);
        t.expect(roView.status === 200, 'perfil Consulta ve el resumen de su unidad', roView.status);
    });

    await run('INV-01', 'Infraestructura física (F–N)', async (t) => {
        const def = c.defs.INFRAESTRUCTURA_FISICA;
        t.expect(def.questions?.map((q) => q.code).join('') === 'FGHIJKLMN', 'nueve preguntas F–N', def.questions?.map((q) => q.code));
        const na = await saveEvaluation(reg, A, def.context, { answers: [{ questionCode: 'F', answer: 'NA' }] });
        t.expect(na.status === 400, 'RN-06: "No aplica" exige justificación', na.body);
        const bad = await saveEvaluation(reg, A, def.context, { answers: [{ questionCode: 'ZZ', answer: 'SI' }] });
        t.expect(bad.status === 400, 'rechaza preguntas que no son del contexto', bad.body);
        const partial = await saveEvaluation(reg, A, def.context, { answers: [{ questionCode: 'F', answer: 'NA', justification: 'Sin cuarto técnico' }] });
        t.expect(partial.status < 300, 'guarda respuesta parcial con justificación', partial.body);
        const p = (await summary(reg, A)).progress.contexts.find((x: any) => x.context === def.context);
        t.expect(p.completed === 1 && p.pending.length === 8, 'RN-06/RN-07: NA justificado cuenta como completo; el resto sigue pendiente', p);
        const ok = await saveEvaluation(reg, A, def.context, { answers: allYes(def) });
        t.expect(ok.status < 300, 'guarda las nueve respuestas', ok.body);
        const p2 = (await summary(reg, A)).progress.contexts.find((x: any) => x.context === def.context);
        t.expect(p2.progress === 100, 'contexto completo al 100 %', p2);
    });

    await run('INV-02', 'Energía eléctrica (O–R)', async (t) => {
        const def = c.defs.ENERGIA_ELECTRICA;
        t.expect(def.questions?.map((q) => q.code).join('') === 'OPQR', 'cuatro preguntas O–R');
        const bad = await saveEvaluation(reg, A, def.context, { answers: [{ questionCode: 'O', answer: 'TAL_VEZ' }] });
        t.expect(bad.status === 400, 'solo admite Sí / No / No aplica', bad.body);
        const ok = await saveEvaluation(reg, A, def.context, { answers: allYes(def) });
        t.expect(ok.status < 300, 'guarda respuestas', ok.body);
    });

    await run('INV-03', 'Servidores (S–AB)', async (t) => {
        const full = await buildAttributes(c.defs.SERVIDORES, c.catalogs, 'X');
        const noBrand = await addEquipment(c, reg, A, 'SERVIDORES', 'SRV-NB', { brandId: undefined, modelId: undefined });
        await pendingThenFix(c, A, 'SERVIDORES', noBrand, { brandId: full.brandId, modelId: full.modelId }, 'marca/modelo obligatorios si el servidor es Físico', t);
        const virtual = (await c.catalogs.byName('SERVER_TYPE', 'Virtual').catch(() => null))?.id;
        if (virtual) {
            const v = await addEquipment(c, reg, A, 'SERVIDORES', 'SRV-VM', { serverTypeId: virtual, brandId: undefined, modelId: undefined });
            t.expect(v.status < 300, 'servidor virtual sin marca/modelo', v.body);
        }
        const neg = await addEquipment(c, reg, A, 'SERVIDORES', 'SRV-NEG', { ramGb: -4 });
        t.expect(neg.status === 400, 'RAM no negativa', neg.body);
        const otherBrand = (await c.catalogs.items('BRAND')).find((b) => b.name === 'QA Dell')!;
        const ciscoModel = (await c.catalogs.items('MODEL')).find((m) => m.name === 'QA Catalyst 9300')!;
        const mismatch = await addEquipment(c, reg, A, 'SERVIDORES', 'SRV-MM', { brandId: otherBrand.id, modelId: ciscoModel.id });
        t.expect(mismatch.status === 400, 'el modelo debe pertenecer a la marca (catálogo dependiente)', mismatch.body);
        const ok = await addEquipment(c, reg, A, 'SERVIDORES', 'SRV-1');
        t.expect(ok.status < 300, 'registra servidor con almacenamiento en valor + unidad', ok.body);
        c.state.serverCode = code('SRV-1');
        c.state.serverEquipmentId = ok.data?.created?.[0]?.equipmentId;
    });

    await run('RN-08', 'Código único por unidad; ID global invariable', async (t) => {
        const dup = await addEquipment(c, reg, A, 'EQUIPOS_USUARIO_FINAL', 'SRV-1');
        t.expect(dup.status === 409, 'mismo código en la misma unidad (aunque sea otro contexto) → 409', dup.body);
        const B = c.units.b.id;
        await rv(c.clients.registradorDestino, B);
        const other = await addEquipment(c, c.clients.registradorDestino, B, 'SERVIDORES', 'SRV-1');
        t.expect(other.status < 300, 'el mismo código se permite en otra unidad', other.body);
        t.expect(other.data?.created?.[0]?.equipmentId !== c.state.serverEquipmentId, 'cada bien tiene su propio ID interno');
        c.state.collisionCodeInB = code('SRV-1');
    });

    await run('INV-04', 'Equipos de red (AC–AH)', async (t) => {
        const half = await addEquipment(c, reg, A, 'EQUIPOS_RED', 'RED-H', { capacityUnitId: undefined });
        await pendingThenFix(c, A, 'EQUIPOS_RED', half, { capacityUnitId: (await c.catalogs.first('CAPACITY_UNIT')).id }, 'capacidad exige su unidad', t);
        const ok = await addEquipment(c, reg, A, 'EQUIPOS_RED', 'RED-1');
        t.expect(ok.status < 300, 'registra equipo de red con función, dispositivo y capacidad separados', ok.body);
    });

    await run('INV-05', 'Red interna LAN (AI–AN)', async (t) => {
        const def = c.defs.RED_LAN;
        const ev = await saveEvaluation(reg, A, def.context, { answers: allYes(def) });
        t.expect(ev.status < 300, 'preguntas AL–AN', ev.body);
        const agg = await buildAttributes(def, c.catalogs, 'LAN');
        const frac = await reg.put(`/inventories/${A}/lan`, { aggregates: [{ ...agg, points: 2.5 }], rowVersion: await rv(reg, A) });
        t.expect(frac.status === 400, 'número de puntos entero', frac.body);
        const ok = await reg.put(`/inventories/${A}/lan`, { aggregates: [agg], rowVersion: await rv(reg, A) });
        t.expect(ok.status < 300, 'guarda agregados por categoría de cable', ok.body);
    });

    await run('INV-08', 'Servicios de Internet (enlaces)', async (t) => {
        const def = c.defs.SERVICIOS_INTERNET;
        const a1 = await buildAttributes(def, c.catalogs, 'ENL-1');
        const r1 = await reg.post(`/inventories/${A}/internet-links`, { attributes: a1, rowVersion: await rv(reg, A) });
        t.expect(r1.status < 300, 'registra enlace', r1.body);
        const a2 = await buildAttributes(def, c.catalogs, 'ENL-2');
        const r2 = await reg.post(`/inventories/${A}/internet-links`, { attributes: a2, rowVersion: await rv(reg, A) });
        t.expect(r2.status < 300, 'admite múltiples enlaces', r2.body);
        const dup = await reg.post(`/inventories/${A}/internet-links`, { attributes: a1, rowVersion: await rv(reg, A) });
        t.expect(dup.status === 409, 'identificador de enlace único', dup.body);
        const ip = await c.clients.admin.post(`/inventories/${A}/internet-links`, { attributes: { ...a1, linkIdentifier: code('ENL-IP'), publicIp: '999.1.1.1' }, rowVersion: await rv(c.clients.admin, A) });
        t.expect(ip.status === 400, 'valida formato de IP', ip.body);
        c.state.linkId = r1.data?.id ?? r1.data?.created?.[0]?.id;
        c.state.linkIdentifier = a1.linkIdentifier;
        c.state.linkAttributes = a1;
    });

    await run('INV-06', 'Firewall (AO–BC)', async (t) => {
        const def = c.defs.FIREWALL;
        const ev = await saveEvaluation(reg, A, def.context, { answers: allYes(def) });
        t.expect(ev.status < 300, 'pregunta AO', ev.body);
        const vpn = await addEquipment(c, reg, A, 'FIREWALL', 'FW-V', { supportsVpn: 'SI', vpnProtocolIds: undefined, publicIp: undefined, technicalOwner: undefined, contact: undefined });
        await pendingThenFix(c, A, 'FIREWALL', vpn, { vpnProtocolIds: [(await c.catalogs.first('VPN_PROTOCOL')).id] }, 'protocolos VPN obligatorios si soporta VPN', t);
        const lic = await addEquipment(c, reg, A, 'FIREWALL', 'FW-L', { licenseExpiresAt: undefined, publicIp: undefined, technicalOwner: undefined, contact: undefined });
        await pendingThenFix(c, A, 'FIREWALL', lic, { licenseExpiresAt: '2027-06-30' }, 'vencimiento obligatorio si la licencia está vigente/vencida', t);
        const badDate = await addEquipment(c, reg, A, 'FIREWALL', 'FW-D', { licenseExpiresAt: '31/12/2027', publicIp: undefined, technicalOwner: undefined, contact: undefined });
        t.expect(badDate.status === 400, 'valida formato de fecha', badDate.body);
        const ghostLink = await addEquipment(c, reg, A, 'FIREWALL', 'FW-G', { internetLinkId: '00000000-0000-4000-8000-000000000000', publicIp: undefined, technicalOwner: undefined, contact: undefined });
        t.expect(ghostLink.status === 400, 'AW: rechaza un enlace que no está registrado en Servicios de Internet', ghostLink.body);
        const linked = await addEquipment(c, reg, A, 'FIREWALL', 'FW-E', { internetLinkId: c.state.linkIdentifier, publicIp: undefined, technicalOwner: undefined, contact: undefined });
        t.expect(linked.status < 300, 'AW: acepta un enlace registrado en INV-08', linked.body);
        const renamed = `${c.state.linkIdentifier}-R`;
        const ren = await reg.patch(`/inventories/${A}/internet-links/${c.state.linkId}`, {
            attributes: { ...c.state.linkAttributes, linkIdentifier: renamed },
            rowVersion: await rv(reg, A),
        });
        const fwE = list(await items(reg, A, 'FIREWALL', 'draft')).find((x: any) => x.code === code('FW-E'));
        t.expect(ren.status < 300 && fwE?.attributes?.internetLinkId === renamed, 'AW: al renombrar el enlace, el firewall conserva la referencia', { status: ren.status, ref: fwE?.attributes?.internetLinkId });
        c.state.linkIdentifier = renamed;
        const sensitive = await addEquipment(c, reg, A, 'FIREWALL', 'FW-S');
        const stored = list(await items(c.clients.admin, A, 'FIREWALL', 'draft')).find((x: any) => x.code === code('FW-S'));
        c.state.registradorWroteSensitive = sensitive.status < 300 && JSON.stringify(stored?.attributes ?? {}).includes('dato-sensible');
        const ok = await addEquipment(c, c.clients.admin, A, 'FIREWALL', 'FW-1', { technicalOwner: 'Ing. QA', contact: '0999999999', publicIp: '190.1.2.3' });
        t.expect(ok.status < 300 || ok.status === 403, 'registra firewall con datos sensibles (usuario con permiso sensible)', ok.body);
        c.state.firewallCode = code(ok.status < 300 ? 'FW-1' : 'FW-S');
    });

    await run('RN-15', 'Permisos sensibles: lectura, escritura, exportación y API', async (t) => {
        const asConsulta = await items(c.clients.consulta, A, 'FIREWALL', 'draft');
        const rec = list(asConsulta).find((x: any) => x.code === c.state.firewallCode) ?? asConsulta.data?.items?.[0];
        t.expect(asConsulta.status === 200 && !!rec, 'consulta lee el firewall', asConsulta.body);
        if (rec) {
            const leaked = ['190.1.2.3', 'Ing. QA', '0999999999'].filter((v) => JSON.stringify(rec.attributes).includes(v));
            t.expect(leaked.length === 0, 'lectura: campos sensibles enmascarados para quien no tiene permiso', rec.attributes);
        }
        const asAdmin = await items(c.clients.admin, A, 'FIREWALL', 'draft');
        t.expect(JSON.stringify(asAdmin.body).includes('190.1.2.3'), 'lectura: visibles para quien tiene permiso sensible');
        t.expect(!c.state.registradorWroteSensitive, 'escritura: el registrador sin permiso sensible no puede grabar IP pública/responsable/contacto');
        const exp = await c.clients.consulta.post('/reports/export', { includeSensitive: true });
        t.expect(exp.status === 403, 'exportación: incluir sensibles sin permiso → 403', exp.status);
    });

    await run('INV-07', 'Equipos de usuario final (BD–BL)', async (t) => {
        const ok = await addEquipment(c, reg, A, 'EQUIPOS_USUARIO_FINAL', 'EUF-1');
        t.expect(ok.status < 300, 'registra equipo de usuario final', ok.body);
        const id = ok.data?.created?.[0]?.id;
        const upd = await reg.patch(`/inventories/${A}/equipment/${id}`, { attributes: { ramGb: 32 }, rowVersion: await rv(reg, A) });
        t.expect(upd.status < 300, 'edita un registro del borrador', upd.body);
    });

    await run('INV-09', 'Registro agrupado', async (t) => {
        const common = await buildAttributes(c.defs.EQUIPOS_USUARIO_FINAL, c.catalogs, 'GRP');
        delete common.code;
        delete common.serialNumber;
        const dupInBatch = await reg.post(`/inventories/${A}/equipment/grouped`, {
            context: 'EQUIPOS_USUARIO_FINAL',
            common,
            items: [{ code: code('GRP-1') }, { code: code('GRP-1') }],
            rowVersion: await rv(reg, A),
        });
        t.expect(dupInBatch.status === 400 || dupInBatch.status === 409, 'valida duplicados dentro del lote', dupInBatch.body);
        const before = list(await items(reg, A, 'EQUIPOS_USUARIO_FINAL')).length;
        const clash = await reg.post(`/inventories/${A}/equipment/grouped`, {
            context: 'EQUIPOS_USUARIO_FINAL',
            common,
            items: [{ code: code('GRP-2') }, { code: code('EUF-1') }],
            rowVersion: await rv(reg, A),
        });
        const after = list(await items(reg, A, 'EQUIPOS_USUARIO_FINAL')).length;
        t.expect(clash.status === 409 && after === before, 'código ya existente en la unidad → nada se guarda (atómico)', { status: clash.status, before, after });
        const ok = await reg.post(`/inventories/${A}/equipment/grouped`, {
            context: 'EQUIPOS_USUARIO_FINAL',
            common,
            items: [
                { code: code('GRP-3'), serialNumber: 'SN-3' },
                { code: code('GRP-4'), serialNumber: 'SN-4' },
                { code: code('GRP-5'), serialNumber: 'SN-5' },
            ],
            rowVersion: await rv(reg, A),
        });
        t.expect(ok.status < 300 && ok.data?.created?.length === 3, 'genera un bien individual por código', ok.body);
    });

    await run('RN-14', 'Concurrencia por versión', async (t) => {
        const current = await rv(reg, A);
        const stale = await reg.post(`/inventories/${A}/equipment`, {
            context: 'EQUIPOS_USUARIO_FINAL',
            attributes: await buildAttributes(c.defs.EQUIPOS_USUARIO_FINAL, c.catalogs, 'CONC'),
            rowVersion: current - 1,
        });
        t.expect(stale.status === 409, 'rowVersion desactualizado → 409 (otro usuario modificó el borrador)', stale.body);
        t.expect(typeof stale.body?.message === 'string' && stale.body.message.length > 0, `mensaje de advertencia ("${stale.body?.message}")`);
    });

    await run('RN-07', 'Cálculo de avance', async (t) => {
        const s = await completeInventory(c, A, 'FILL');
        const ctxs = s.progress.contexts.filter((x: any) => x.enabled);
        const req = ctxs.reduce((a: number, x: any) => a + x.required, 0);
        const done = ctxs.reduce((a: number, x: any) => a + x.completed, 0);
        t.expect(s.progress.required === req && s.progress.completed === done, 'avance = completos / obligatorios aplicables', s.progress);
        t.expect(s.progress.progress === 100, 'inventario completo al 100 %', s.progress.progress);
    });
}

export async function revision(c: Ctx) {
    const reg = c.clients.registrador;
    const sup = c.clients.supervisor;
    const A = c.units.a.id;

    await run('REV-01', 'Revisión y aprobación (envío)', async (t) => {
        const sub = await reg.post(`/inventories/${A}/submit`, { rowVersion: await rv(reg, A) });
        t.expect(sub.status < 300, 'envía a revisión', sub.body);
        const s = await summary(reg, A);
        t.expect(s.draft?.status === 'PENDIENTE_REVISION', 'RN-02: En edición → Pendiente de revisión', s.draft?.status);
        c.state.versionId = s.draft?.id;
        const locked = await addEquipment(c, reg, A, 'EQUIPOS_USUARIO_FINAL', 'LOCK');
        t.expect(locked.status === 409, 'el borrador queda bloqueado mientras se revisa', locked.body);
        const pending = await sup.get('/reviews/pending', { page: 1, size: 50 });
        t.expect(list(pending).some((v: any) => (v.id ?? v.versionId) === c.state.versionId), 'aparece en la bandeja del supervisor', pending.body);
        const regInbox = await reg.get('/reviews/pending');
        t.expect(regInbox.status === 403, 'el registrador no revisa', regInbox.status);
        const adminApprove = await c.clients.admin.post(`/reviews/${c.state.versionId}/approve`);
        t.expect(adminApprove.status === 403, 'el administrador no aprueba (separación de funciones)', adminApprove.status);
        const detail = await sup.get(`/inventories/versions/${c.state.versionId}`);
        t.expect(detail.status === 200, 'el supervisor revisa la versión completa', detail.body);
    });

    await run('REV-02', 'Observaciones de revisión', async (t) => {
        const empty = await sup.post(`/reviews/${c.state.versionId}/return`, { observations: [] });
        t.expect(empty.status === 400, 'observación obligatoria', empty.body);
        const ret = await sup.post(`/reviews/${c.state.versionId}/return`, { observations: [{ context: 'SERVIDORES', observation: 'Verificar RAM del servidor' }] });
        t.expect(ret.status < 300, 'devuelve con observación por contexto', ret.body);
        const s = await summary(reg, A);
        t.expect(s.draft?.status === 'OBSERVADO' || s.draft?.status === 'EN_EDICION', 'RN-02: Pendiente → Observado', s.draft?.status);
        const obs = s.observations?.[0];
        t.expect(!!obs && /RAM/.test(obs.observation) && obs.context === 'SERVIDORES' && !!obs.actorUsername && !!(obs.createdAt ?? obs.occurredAt), 'registra observación, contexto, actor y fecha', s.observations);
        const fix = await addEquipment(c, reg, A, 'EQUIPOS_USUARIO_FINAL', 'FIX');
        t.expect(fix.status < 300, 'RN-02/RN-03: Observado → En edición; el registrador corrige', fix.body);
        const again = await reg.post(`/inventories/${A}/submit`, { rowVersion: await rv(reg, A) });
        t.expect(again.status < 300, 'reenvía a revisión', again.body);
    });

    await run('REV-01b', 'Aprobación', async (t) => {
        const ok = await sup.post(`/reviews/${c.state.versionId}/approve`);
        t.expect(ok.status < 300, 'el supervisor aprueba la versión', ok.body);
        const s = await summary(reg, A);
        t.expect(s.current?.id === c.state.versionId && s.current?.status === 'APROBADO', 'pasa a versión vigente', s.current);
        t.expect(!s.draft, 'RN-01: no queda borrador hasta que se abra otro', s.draft);
        const twice = await sup.post(`/reviews/${c.state.versionId}/approve`);
        t.expect(twice.status === 409, 'no se aprueba dos veces', twice.status);
        t.expect(!!s.current?.reviewedByUsername && !!s.current?.reviewedAt, 'registra quién y cuándo aprobó', s.current);
    });
}

export async function segundoCicloEImportacion(c: Ctx) {
    const reg = c.clients.registrador;
    const sup = c.clients.supervisor;
    const A = c.units.a.id;
    let batchId = '';

    await run('RN-01', 'Borrador sobre la versión vigente', async (t) => {
        const open = await reg.post(`/inventories/${A}/draft`);
        t.expect(open.status < 300 && open.data?.basedOnVersionId === c.state.versionId, 'el nuevo borrador parte de la versión aprobada', open.body);
        const s = await summary(reg, A);
        t.expect(!!s.draft && s.current?.id === c.state.versionId, 'coexisten borrador editable y versión vigente', { draft: s.draft?.id, current: s.current?.id });
        const cur = list(await items(reg, A, 'SERVIDORES', 'current'));
        const dr = list(await items(reg, A, 'SERVIDORES', 'draft'));
        t.expect(cur.length > 0 && cur.length === dr.length, 'el borrador copia los registros vigentes', { cur: cur.length, dr: dr.length });
    });

    await run('IMP-01', 'Carga masiva (plantilla y validación)', async (t) => {
        const tpl = await reg.get('/bulk-import/templates/EQUIPOS_USUARIO_FINAL');
        t.expect(tpl.status === 200 && !!tpl.data?.contentBase64, 'descarga plantilla por contexto', tpl.status);
        const noTpl = await reg.get('/bulk-import/templates/INFRAESTRUCTURA_FISICA');
        t.expect(noTpl.status === 400, 'contextos de evaluación no admiten carga masiva', noTpl.status);
        const ext = await reg.post('/bulk-import/validate', { unitId: A, context: 'EQUIPOS_USUARIO_FINAL', fileName: 'datos.csv', contentBase64: tpl.data.contentBase64 });
        t.expect(ext.status === 400, 'solo .xlsx', ext.body);
        const garbage = await reg.post('/bulk-import/validate', { unitId: A, context: 'EQUIPOS_USUARIO_FINAL', fileName: 'x.xlsx', contentBase64: Buffer.from('no es excel').toString('base64') });
        t.expect(garbage.status === 400, 'valida la estructura del archivo', garbage.body);

        const wb = new ExcelJS.Workbook();
        await wb.xlsx.load(Buffer.from(tpl.data.contentBase64, 'base64') as any);
        const ws = wb.getWorksheet('Datos') ?? wb.worksheets[0];
        const headers = (ws.getRow(1).values as any[]).map((h) => String(h ?? '').replace(' *', ''));
        const def = c.defs.EQUIPOS_USUARIO_FINAL as any;
        const attrs = await buildAttributes(def, c.catalogs, 'IMP');
        const labelFor = (key: string) => def.fields.find((f: any) => f.key === key)?.label;
        const valueFor = async (key: string, v: any) => {
            const f = def.fields.find((x: any) => x.key === key);
            if (!f?.catalog) return v;
            return (await c.catalogs.items(f.catalog)).find((i) => i.id === v)?.name;
        };
        const rowOf = async (over: Record<string, any>) => {
            const values: any[] = [];
            for (const [key, v] of Object.entries({ ...attrs, ...over })) {
                const col = headers.indexOf(labelFor(key));
                if (col > 0) values[col] = await valueFor(key, v);
            }
            return values;
        };
        // Lote con errores: fila válida, código duplicado en el archivo, código existente, RAM inválida y marca inexistente
        ws.addRow(await rowOf({ code: code('IMP-1') }));
        ws.addRow(await rowOf({ code: code('IMP-1') }));
        ws.addRow(await rowOf({ code: code('EUF-1') }));
        ws.addRow(await rowOf({ code: code('IMP-4'), ramGb: 'mucha' }));
        const bad = await ws.addRow(await rowOf({ code: code('IMP-5') }));
        bad.getCell(headers.indexOf(labelFor('brandId'))).value = 'Marca inexistente';
        const errBuf = Buffer.from(await wb.xlsx.writeBuffer()).toString('base64');
        const v1 = await reg.post('/bulk-import/validate', { unitId: A, context: 'EQUIPOS_USUARIO_FINAL', fileName: 'con-errores.xlsx', contentBase64: errBuf });
        t.expect(v1.status < 300 && v1.data?.status === 'CON_ERRORES', 'detecta errores', v1.body);
        t.expect(v1.data?.totalRows === 5 && v1.data?.validRows === 1 && v1.data?.duplicates === 2, 'calcula filas válidas, con error y duplicados', v1.data);
        t.expect((v1.data?.errors ?? []).every((e: any) => e.row && e.field && e.cause), 'detalle fila / campo / causa', v1.data?.errors);
        t.expect((v1.data?.errors ?? []).some((e: any) => /no actualiza/i.test(e.cause)), 'RN-11: un código existente no se actualiza');
        const blocked = await reg.post(`/bulk-import/${v1.data?.id}/confirm`, { rowVersion: await rv(reg, A) });
        t.expect(blocked.status === 409, 'IMP-02: bloquea confirmar un lote con errores', blocked.body);

        const wb2 = new ExcelJS.Workbook();
        await wb2.xlsx.load(Buffer.from(tpl.data.contentBase64, 'base64') as any);
        const ws2 = wb2.getWorksheet('Datos') ?? wb2.worksheets[0];
        ws2.addRow(await rowOf({ code: code('IMP-A'), serialNumber: 'SN-A' }));
        ws2.addRow(await rowOf({ code: code('IMP-B'), serialNumber: 'SN-B' }));
        const v2 = await reg.post('/bulk-import/validate', {
            unitId: A,
            context: 'EQUIPOS_USUARIO_FINAL',
            fileName: 'ok.xlsx',
            contentBase64: Buffer.from(await wb2.xlsx.writeBuffer()).toString('base64'),
        });
        t.expect(v2.data?.status === 'VALIDADO' && v2.data?.validRows === 2, 'lote válido', v2.body);
        batchId = v2.data?.id;
        const foreign = await c.clients.registradorDestino.post('/bulk-import/validate', { unitId: A, context: 'EQUIPOS_USUARIO_FINAL', fileName: 'x.xlsx', contentBase64: errBuf });
        t.expect(foreign.status === 403, 'no importa en unidades no asignadas', foreign.status);
    });

    await run('IMP-02', 'Resultado y confirmación de importación', async (t) => {
        const before = list(await items(reg, A, 'EQUIPOS_USUARIO_FINAL')).length;
        const ok = await reg.post(`/bulk-import/${batchId}/confirm`, { rowVersion: await rv(reg, A) });
        t.expect(ok.status < 300 && ok.data?.imported === 2, 'importa las filas válidas', ok.body);
        const after = list(await items(reg, A, 'EQUIPOS_USUARIO_FINAL'));
        t.expect(after.length === before + 2 && after.filter((x: any) => x.origin === 'IMPORTACION' || x.origin === 'IMPORT').length >= 2, 'quedan en el borrador marcadas como importadas', {
            before,
            after: after.length,
            origins: [...new Set(after.map((x: any) => x.origin))],
        });
        const again = await reg.post(`/bulk-import/${batchId}/confirm`, { rowVersion: await rv(reg, A) });
        t.expect(again.status === 409, 'un lote no se importa dos veces', again.status);
        const val = await eventually(() => c.clients.admin.get('/audit/events', { entityId: batchId, page: 1, size: 10 }), (r) => list(r).length > 0);
        const imp = await eventually(() => c.clients.admin.get('/audit/events', { action: 'EQUIPMENT_IMPORTED', unitId: A, page: 1, size: 10 }), (r) => list(r).length > 0);
        t.expect(list(val).length > 0 && list(imp).length > 0, 'registra el resultado en auditoría (IMPORT_VALIDATED + EQUIPMENT_IMPORTED)', { val: list(val).length, imp: list(imp).length });
    });

    await run('RN-04', 'La aprobación sustituye sin eliminar', async (t) => {
        const sub = await reg.post(`/inventories/${A}/submit`, { rowVersion: await rv(reg, A) });
        t.expect(sub.status < 300, 'segundo envío', sub.body);
        const v2 = (await summary(reg, A)).draft?.id;
        const ok = await sup.post(`/reviews/${v2}/approve`);
        t.expect(ok.status < 300, 'segunda aprobación', ok.body);
        const versions = list(await reg.get(`/inventories/${A}/versions`));
        const old = versions.find((v: any) => v.id === c.state.versionId);
        const cur = versions.find((v: any) => v.id === v2);
        t.expect(old?.status === 'HISTORICO' && cur?.status === 'APROBADO', 'la anterior pasa a histórico y la nueva queda vigente', versions.map((v: any) => [v.number, v.status]));
        c.state.version2 = v2;
    });

    await run('HIS-01', 'Versiones de inventario', async (t) => {
        const versions = list(await c.clients.consulta.get(`/inventories/${A}/versions`));
        t.expect(versions.length >= 2 && versions.every((v: any) => v.number && v.status), 'lista versiones con número, estado y fecha', versions);
        const oldItems = list(await items(c.clients.consulta, A, 'EQUIPOS_USUARIO_FINAL', c.state.versionId));
        const newItems = list(await items(c.clients.consulta, A, 'EQUIPOS_USUARIO_FINAL', c.state.version2));
        t.expect(newItems.length === oldItems.length + 2, 'cada versión conserva su contenido (inmutable)', { old: oldItems.length, new: newItems.length });
        const edit = await reg.patch(`/inventories/${A}/equipment/${oldItems[0]?.id}`, { attributes: { ramGb: 1 }, rowVersion: 1 });
        t.expect(edit.status >= 400, 'no se puede editar una versión aprobada', edit.status);
        const detail = await c.clients.consulta.get(`/inventories/versions/${c.state.versionId}`);
        t.expect(detail.status === 200, 'detalle de una versión histórica', detail.status);
        const cmp = await c.clients.consulta.get(`/inventories/versions/${c.state.versionId}/compare/${c.state.version2}`);
        const euf = cmp.data?.contexts?.find((x: any) => x.context === 'EQUIPOS_USUARIO_FINAL');
        t.expect(cmp.status === 200 && euf?.changed && euf.items.added.length === 2, 'Comparar: detecta los equipos agregados entre versiones', { status: cmp.status, added: euf?.items?.added?.length });
        const self = await c.clients.consulta.get(`/inventories/versions/${c.state.version2}/compare/${c.state.version2}`);
        t.expect(self.status === 200 && self.data.contexts.every((x: any) => !x.changed), 'Comparar: una versión consigo misma no tiene diferencias', self.status);
        const otherUnit = list(await c.clients.admin.get(`/inventories/${c.units.b.id}/versions`))[0];
        if (otherUnit) {
            const cross = await c.clients.admin.get(`/inventories/versions/${c.state.version2}/compare/${otherUnit.id}`);
            t.expect(cross.status === 400, 'Comparar: solo versiones de la misma unidad', cross.status);
        }
    });
}
