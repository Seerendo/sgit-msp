import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Repository } from 'typeorm';

import { AuditEmitterService } from 'lib/modules/audit';
import {
    AppModule,
    assertUnitAccess,
    AuthUser,
    ContextDefinition,
    EvaluationAnswer,
    getContextDefinition,
    hasPermission,
    INVENTORY_CONTEXTS,
    InventoryContext,
    InventoryVersionStatus,
    maskSensitive,
    perm,
    PermissionAction,
    scopedUnitIds,
    SENSITIVE_FIELDS,
} from 'lib/shared';
import { RpcBadRequestException, RpcConflictException, RpcNotFoundException, RpcUnprocessableException } from 'lib/shared/errors';

import {
    IEquipmentData,
    IEquipmentUpdateData,
    IEvaluationData,
    IGroupedEquipmentData,
    IInternetLinkData,
    ILanData,
} from '../../domain/interfaces/inventory.interface';
import {
    ContextStateORM,
    EquipmentORM,
    EquipmentRecordORM,
    EvaluationAnswerORM,
    InternetLinkORM,
    InventoryORM,
    InventoryVersionORM,
    LanAggregateORM,
    ReviewObservationORM,
} from '../../infrastructure/dbal/entities';
import { InventoryErrors } from '../../infrastructure/errors/error-message.enum';
import { CatalogProxy } from '../../infrastructure/proxies/catalog.proxy';
import { OrganizationProxy } from '../../infrastructure/proxies/organization.proxy';
import { catalogIdsOf, FieldError, linkRefsOf, sanitizeAttributes, validateCatalogRefs } from '../helpers/attributes';
import { DraftService } from './draft.service';
import { ProgressService } from './progress.service';

const SENSITIVE_PERM = perm(AppModule.INVENTORY, PermissionAction.SENSITIVE);

@Injectable()
export class InventoryService {
    constructor(
        private readonly dataSource: DataSource,
        private readonly drafts: DraftService,
        private readonly progress: ProgressService,
        private readonly catalog: CatalogProxy,
        private readonly organization: OrganizationProxy,
        private readonly audit: AuditEmitterService,
        @InjectRepository(InventoryORM) private readonly inventories: Repository<InventoryORM>,
        @InjectRepository(InventoryVersionORM) private readonly versions: Repository<InventoryVersionORM>,
        @InjectRepository(EquipmentRecordORM) private readonly records: Repository<EquipmentRecordORM>,
        @InjectRepository(EquipmentORM) private readonly equipment: Repository<EquipmentORM>,
        @InjectRepository(EvaluationAnswerORM) private readonly answers: Repository<EvaluationAnswerORM>,
        @InjectRepository(ContextStateORM) private readonly states: Repository<ContextStateORM>,
        @InjectRepository(LanAggregateORM) private readonly lans: Repository<LanAggregateORM>,
        @InjectRepository(InternetLinkORM) private readonly links: Repository<InternetLinkORM>,
        @InjectRepository(ReviewObservationORM) private readonly observations: Repository<ReviewObservationORM>,
    ) {}

    contextsDefinition() {
        return INVENTORY_CONTEXTS;
    }

    /** INV-00: pendientes, contextos habilitados y última versión aprobada. */
    async summary(unitId: string, user: AuthUser) {
        assertUnitAccess(user, unitId);
        const inventory = await this.drafts.getInventory(unitId);
        const enabled = await this.organization.enabledContexts(unitId);
        const [draft, current] = await Promise.all([
            inventory.draftVersionId ? this.versions.findOneBy({ id: inventory.draftVersionId }) : null,
            inventory.currentVersionId ? this.versions.findOneBy({ id: inventory.currentVersionId }) : null,
        ]);
        const working = draft ?? current;
        const progress = working ? await this.progress.compute(working.id, enabled) : null;
        const observations = draft ? await this.observations.find({ where: { versionId: draft.id }, order: { createdAt: 'DESC' } }) : [];
        return {
            unitId,
            enabledContexts: enabled,
            draft: draft ? this.versionView(draft) : null,
            current: current ? this.versionView(current) : null,
            progress,
            observations,
        };
    }

    openDraft(unitId: string, user: AuthUser) {
        assertUnitAccess(user, unitId);
        return this.drafts.openDraft(unitId, user).then((v) => this.versionView(v));
    }

    /** INV-01/02/05/06: evaluación general Sí / No / No aplica. */
    async saveEvaluation(data: IEvaluationData, user: AuthUser) {
        assertUnitAccess(user, data.unitId);
        const def = await this.enabledDefinition(data.unitId, data.context);
        for (const a of data.answers ?? []) {
            if (!def.questions.some((q) => q.code === a.questionCode))
                throw new RpcBadRequestException(`${InventoryErrors.INVALID_QUESTION}: ${a.questionCode}`);
            if (a.answer === EvaluationAnswer.NA && !a.justification?.trim())
                throw new RpcBadRequestException(`${InventoryErrors.NA_JUSTIFICATION} (${a.questionCode})`);
        }
        if (data.notApplicable && !data.notApplicableJustification?.trim()) throw new RpcBadRequestException(InventoryErrors.NA_JUSTIFICATION);

        return this.dataSource.transaction(async (em) => {
            const draft = await this.drafts.lockEditableDraft(em, data.unitId, data.rowVersion);
            for (const a of data.answers ?? []) {
                await em.upsert(
                    EvaluationAnswerORM,
                    {
                        versionId: draft.id,
                        context: def.context,
                        questionCode: a.questionCode,
                        answer: a.answer,
                        justification: a.justification?.trim() || null,
                    },
                    ['versionId', 'questionCode'],
                );
            }
            if (data.notApplicable !== undefined) {
                await em.upsert(
                    ContextStateORM,
                    {
                        versionId: draft.id,
                        context: def.context,
                        notApplicable: !!data.notApplicable,
                        justification: data.notApplicableJustification?.trim() || null,
                    },
                    ['versionId', 'context'],
                );
            }
            const rowVersion = await this.drafts.touch(em, draft);
            this.audit.record({
                source: 'ms-inventory',
                action: 'EVALUATION_SAVED',
                entity: 'inventory_version',
                entityId: draft.id,
                unitId: data.unitId,
                actorId: user.sub,
                actorUsername: user.username,
                after: { context: def.context, answers: data.answers },
            });
            return { rowVersion };
        });
    }

    async evaluation(unitId: string, context: InventoryContext, selector: string, user: AuthUser) {
        assertUnitAccess(user, unitId);
        const version = await this.drafts.resolveVersion(unitId, selector);
        if (!version) return { answers: [], state: null };
        const [answers, state] = await Promise.all([
            this.answers.findBy({ versionId: version.id, context }),
            this.states.findOneBy({ versionId: version.id, context }),
        ]);
        return { versionId: version.id, rowVersion: version.rowVersion, answers, state };
    }

    /** Lista equipos de un contexto en la versión indicada, con etiquetas de catálogo y enmascarado (RN-15). */
    async listEquipment(unitId: string, context: InventoryContext, selector: string, user: AuthUser) {
        assertUnitAccess(user, unitId);
        const def = getContextDefinition(context);
        const version = await this.drafts.resolveVersion(unitId, selector);
        if (!version) return { versionId: null, items: [], catalogLabels: {} };
        const canSensitive = hasPermission(user, SENSITIVE_PERM);

        let items: any[];
        if (context === InventoryContext.RED_LAN) {
            items = (await this.lans.findBy({ versionId: version.id })).map((l) => ({ id: l.id, attributes: l.attributes }));
        } else if (context === InventoryContext.SERVICIOS_INTERNET) {
            items = (await this.links.findBy({ versionId: version.id })).map((l) => ({
                id: l.id,
                linkIdentifier: l.linkIdentifier,
                attributes: l.attributes,
            }));
        } else {
            const rows = await this.records.find({
                where: { versionId: version.id, context },
                relations: { equipment: true },
                order: { equipment: { code: 'ASC' } },
            });
            items = rows.map((r) => ({
                id: r.id,
                equipmentId: r.equipmentId,
                code: r.equipment.code,
                origin: r.equipment.origin,
                attributes: r.attributes,
                updatedAt: r.updatedAt,
            }));
        }
        items = items.map((i) => ({ ...i, attributes: maskSensitive(i.attributes, SENSITIVE_FIELDS[context], canSensitive) }));
        const catalogLabels = await this.labels(
            def,
            items.map((i) => i.attributes),
        );
        return { versionId: version.id, status: version.status, rowVersion: version.rowVersion, items, catalogLabels };
    }

    /** INV-03/04/06/07: registro individual. */
    async createEquipment(data: IEquipmentData, user: AuthUser) {
        return this.createGrouped(
            {
                unitId: data.unitId,
                context: data.context,
                common: data.attributes,
                items: [{ code: data.attributes?.code, serialNumber: data.attributes?.serialNumber }],
                rowVersion: data.rowVersion,
            },
            user,
            'MANUAL',
        );
    }

    /** INV-09 / RN-09: registro agrupado → un bien por código; valida todos antes de guardar (atómico). */
    async createGrouped(data: IGroupedEquipmentData, user: AuthUser, origin: EquipmentORM['origin'] = 'AGRUPADO', em?: EntityManager) {
        assertUnitAccess(user, data.unitId);
        const def = await this.enabledDefinition(data.unitId, data.context);
        if (!def.fields.some((f) => f.key === 'code')) throw new RpcBadRequestException(InventoryErrors.CONTEXT_KIND);

        const codes = (data.items ?? []).map((i) => String(i.code ?? '').trim());
        if (!codes.length || codes.some((c) => !c)) throw new RpcBadRequestException('Debe indicar el código de inventario de cada equipo');
        const repeated = codes.filter((c, i) => codes.indexOf(c) !== i);
        if (repeated.length) throw new RpcConflictException(InventoryErrors.DUPLICATE_IN_BATCH, { codes: [...new Set(repeated)] });

        const prepared = await Promise.all(
            data.items.map(async (item) => {
                const attrs = {
                    ...data.common,
                    code: String(item.code).trim(),
                    ...(item.serialNumber !== undefined ? { serialNumber: item.serialNumber } : {}),
                };
                return this.validateAttributes(def, attrs);
            }),
        );

        return this.persistEquipment({ unitId: data.unitId, def, rows: prepared, rowVersion: data.rowVersion, origin }, user, em);
    }

    /** Inserta bienes ya validados en el borrador: un ID invariable por código (RN-08/09/11). Atómico. */
    async persistEquipment(
        params: { unitId: string; def: ContextDefinition; rows: Record<string, any>[]; rowVersion?: number; origin: EquipmentORM['origin'] },
        user: AuthUser,
        em?: EntityManager,
    ) {
        const { unitId, def, origin } = params;
        // RN-15: sin permiso sensible no se graban campos sensibles (igual que en edición y enlaces)
        const canSensitive = hasPermission(user, SENSITIVE_PERM);
        const rows = canSensitive
            ? params.rows
            : params.rows.map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => !SENSITIVE_FIELDS[def.context].includes(k))));
        const codes = rows.map((r) => r.code);
        const run = async (m: EntityManager) => {
            const draft = await this.drafts.lockEditableDraft(m, unitId, params.rowVersion);
            if (def.equipmentEnabledWhen) {
                const a = await m.findOneBy(EvaluationAnswerORM, { versionId: draft.id, questionCode: def.equipmentEnabledWhen.question });
                if (a?.answer !== def.equipmentEnabledWhen.answer) throw new RpcUnprocessableException(InventoryErrors.FIREWALL_DISABLED);
            }
            const taken = await m.find(EquipmentORM, { where: { unitId, code: In(codes) } });
            if (taken.length) throw new RpcConflictException(InventoryErrors.DUPLICATE_CODE, { codes: taken.map((t) => t.code) });
            await this.assertLinkRefs(m, draft.id, def, rows);

            const created = [];
            for (const attrs of rows) {
                const eq = await m.save(
                    m.create(EquipmentORM, { unitId, context: def.context, ownerId: attrs.ownerId, code: attrs.code, origin, createdBy: user.sub }),
                );
                const rec = await m.save(
                    m.create(EquipmentRecordORM, {
                        versionId: draft.id,
                        equipmentId: eq.id,
                        context: def.context,
                        attributes: attrs,
                        updatedBy: user.sub,
                    }),
                );
                created.push({ id: rec.id, equipmentId: eq.id, code: eq.code });
            }
            const rowVersion = await this.drafts.touch(m, draft);
            this.audit.record({
                source: 'ms-inventory',
                action: origin === 'IMPORTACION' ? 'EQUIPMENT_IMPORTED' : created.length > 1 ? 'EQUIPMENT_CREATED_GROUPED' : 'EQUIPMENT_CREATED',
                entity: 'equipment',
                entityId: created.length === 1 ? created[0].equipmentId : undefined,
                unitId,
                actorId: user.sub,
                actorUsername: user.username,
                after: { context: def.context, codes },
            });
            return { rowVersion, created, quantity: created.length };
        };
        return em ? run(em) : this.dataSource.transaction(run);
    }

    /** Actualiza características de un equipo en el borrador (no cambia ID; RN-08). */
    async updateEquipment(data: IEquipmentUpdateData, user: AuthUser) {
        assertUnitAccess(user, data.unitId);
        return this.dataSource.transaction(async (em) => {
            const draft = await this.drafts.lockEditableDraft(em, data.unitId, data.rowVersion);
            const record = await em.findOne(EquipmentRecordORM, {
                where: { id: data.recordId, versionId: draft.id },
                relations: { equipment: true },
            });
            if (!record) throw new RpcNotFoundException(InventoryErrors.RECORD_NOT_FOUND);
            const def = getContextDefinition(record.context);

            // Campos sensibles: sin permiso se conservan los valores existentes
            const incoming = { ...data.attributes };
            if (!hasPermission(user, SENSITIVE_PERM)) for (const k of SENSITIVE_FIELDS[record.context]) delete incoming[k];
            const merged = { ...record.attributes, ...incoming };
            const attrs = await this.validateAttributes(def, merged);
            await this.assertLinkRefs(em, draft.id, def, [attrs]);

            if (attrs.code !== record.equipment.code) {
                const taken = await em.findOneBy(EquipmentORM, { unitId: data.unitId, code: attrs.code });
                if (taken && taken.id !== record.equipmentId) throw new RpcConflictException(InventoryErrors.DUPLICATE_CODE, { codes: [attrs.code] });
            }
            await em.update(EquipmentORM, record.equipmentId, { code: attrs.code, ownerId: attrs.ownerId });
            const before = record.attributes;
            await em.update(EquipmentRecordORM, record.id, { attributes: attrs, updatedBy: user.sub });
            const rowVersion = await this.drafts.touch(em, draft);
            this.audit.record({
                source: 'ms-inventory',
                action: 'EQUIPMENT_UPDATED',
                entity: 'equipment',
                entityId: record.equipmentId,
                unitId: data.unitId,
                actorId: user.sub,
                actorUsername: user.username,
                before,
                after: attrs,
            });
            return { rowVersion };
        });
    }

    /** INV-05: reemplaza el conjunto de agregados LAN del borrador. */
    async saveLan(data: ILanData, user: AuthUser) {
        assertUnitAccess(user, data.unitId);
        const def = await this.enabledDefinition(data.unitId, InventoryContext.RED_LAN);
        const prepared = await Promise.all((data.aggregates ?? []).map((a) => this.validateAttributes(def, a)));
        return this.dataSource.transaction(async (em) => {
            const draft = await this.drafts.lockEditableDraft(em, data.unitId, data.rowVersion);
            await em.delete(LanAggregateORM, { versionId: draft.id });
            if (prepared.length)
                await em.insert(
                    LanAggregateORM,
                    prepared.map((attributes) => ({ versionId: draft.id, attributes })),
                );
            const rowVersion = await this.drafts.touch(em, draft);
            this.audit.record({
                source: 'ms-inventory',
                action: 'LAN_SAVED',
                entity: 'inventory_version',
                entityId: draft.id,
                unitId: data.unitId,
                actorId: user.sub,
                actorUsername: user.username,
                after: { aggregates: prepared },
            });
            return { rowVersion };
        });
    }

    /** INV-08: alta/edición de enlace (identificación única por unidad). */
    async saveInternetLink(data: IInternetLinkData, user: AuthUser) {
        assertUnitAccess(user, data.unitId);
        const def = await this.enabledDefinition(data.unitId, InventoryContext.SERVICIOS_INTERNET);
        return this.dataSource.transaction(async (em) => {
            const draft = await this.drafts.lockEditableDraft(em, data.unitId, data.rowVersion);
            const existing = data.linkId ? await em.findOneBy(InternetLinkORM, { id: data.linkId, versionId: draft.id }) : null;
            if (data.linkId && !existing) throw new RpcNotFoundException(InventoryErrors.RECORD_NOT_FOUND);
            const incoming = { ...data.attributes };
            if (!hasPermission(user, SENSITIVE_PERM)) for (const k of SENSITIVE_FIELDS[def.context]) delete incoming[k];
            const attrs = await this.validateAttributes(def, { ...(existing?.attributes ?? {}), ...incoming });
            if (!attrs.linkIdentifier) throw new RpcBadRequestException('La identificación del enlace es obligatoria');

            const dup = await em.findOneBy(InternetLinkORM, { versionId: draft.id, linkIdentifier: attrs.linkIdentifier });
            if (dup && dup.id !== existing?.id) throw new RpcConflictException('La identificación del enlace ya existe en la unidad');
            let id = existing?.id;
            if (existing) {
                await em.update(InternetLinkORM, existing.id, { linkIdentifier: attrs.linkIdentifier, attributes: attrs });
                if (existing.linkIdentifier !== attrs.linkIdentifier) await this.renameLinkRefs(em, draft.id, existing.linkIdentifier, attrs.linkIdentifier);
            }
            else
                id = (await em.save(em.create(InternetLinkORM, { versionId: draft.id, linkIdentifier: attrs.linkIdentifier, attributes: attrs }))).id;
            const rowVersion = await this.drafts.touch(em, draft);
            this.audit.record({
                source: 'ms-inventory',
                action: existing ? 'INTERNET_LINK_UPDATED' : 'INTERNET_LINK_CREATED',
                entity: 'internet_link',
                entityId: id,
                unitId: data.unitId,
                actorId: user.sub,
                actorUsername: user.username,
                before: existing?.attributes,
                after: attrs,
            });
            return { id, rowVersion };
        });
    }

    /** INV-00: enviar a revisión; bloquear envío incompleto. */
    async submit(unitId: string, rowVersion: number, user: AuthUser) {
        assertUnitAccess(user, unitId);
        const enabled = await this.organization.enabledContexts(unitId);
        return this.dataSource.transaction(async (em) => {
            const draft = await this.drafts.lockEditableDraft(em, unitId, rowVersion);
            const result = await this.progress.compute(draft.id, enabled);
            const incomplete = result.contexts.filter((c) => c.enabled && c.pending.length);
            if (incomplete.length)
                throw new RpcUnprocessableException(
                    InventoryErrors.INCOMPLETE,
                    incomplete.map((c) => ({ context: c.context, title: c.title, pending: c.pending })),
                );

            await em.update(InventoryVersionORM, draft.id, {
                status: InventoryVersionStatus.PENDIENTE_REVISION,
                enabledContexts: enabled,
                progress: result.progress,
                submittedAt: new Date(),
                submittedBy: user.sub,
                submittedByUsername: user.username,
            });
            this.audit.record({
                source: 'ms-inventory',
                action: 'INVENTORY_SUBMITTED',
                entity: 'inventory_version',
                entityId: draft.id,
                unitId,
                actorId: user.sub,
                actorUsername: user.username,
                after: { number: draft.number },
            });
            return this.versionView(await em.findOneByOrFail(InventoryVersionORM, { id: draft.id }));
        });
    }

    /** HIS-01: versiones de la unidad. */
    async versionsList(unitId: string, user: AuthUser) {
        assertUnitAccess(user, unitId);
        const rows = await this.versions.find({ where: { unitId }, order: { number: 'DESC' } });
        const inventory = await this.drafts.getInventory(unitId);
        return rows.map((v) => ({
            ...this.versionView(v),
            isCurrent: v.id === inventory.currentVersionId,
            isDraft: v.id === inventory.draftVersionId,
        }));
    }

    /** Detalle completo de una versión (para revisión, historial y comparación). */
    async versionDetail(versionId: string, user: AuthUser) {
        const version = await this.drafts.findVersion(versionId);
        assertUnitAccess(user, version.unitId);
        const canSensitive = hasPermission(user, SENSITIVE_PERM);
        const [answers, states, records, lans, links, observations] = await Promise.all([
            this.answers.findBy({ versionId }),
            this.states.findBy({ versionId }),
            this.records.find({ where: { versionId }, relations: { equipment: true } }),
            this.lans.findBy({ versionId }),
            this.links.findBy({ versionId }),
            this.observations.find({ where: { versionId }, order: { createdAt: 'DESC' } }),
        ]);
        const contexts = await Promise.all(
            INVENTORY_CONTEXTS.map(async (def) => {
                const rows =
                    def.context === InventoryContext.RED_LAN
                        ? lans.map((l) => ({ id: l.id, attributes: l.attributes }))
                        : def.context === InventoryContext.SERVICIOS_INTERNET
                          ? links.map((l) => ({ id: l.id, attributes: l.attributes }))
                          : records
                                .filter((r) => r.context === def.context)
                                .map((r) => ({ id: r.id, equipmentId: r.equipmentId, code: r.equipment.code, attributes: r.attributes }));
                const masked = rows.map((r) => ({ ...r, attributes: maskSensitive(r.attributes, SENSITIVE_FIELDS[def.context], canSensitive) }));
                return {
                    context: def.context,
                    title: def.title,
                    answers: answers.filter((a) => a.context === def.context),
                    state: states.find((s) => s.context === def.context) ?? null,
                    items: masked,
                    catalogLabels: await this.labels(
                        def,
                        masked.map((m) => m.attributes),
                    ),
                };
            }),
        );
        return { version: this.versionView(version), contexts, observations };
    }

    /**
     * HIS-01 "Comparar": diferencias de `fromVersionId` a `toVersionId` (misma unidad).
     * Equipos se emparejan por ID invariable (RN-08), enlaces por identificación y agregados LAN por categoría + estado.
     * Sin permiso sensible, los campos protegidos no se comparan ni se devuelven (RN-15).
     */
    async compareVersions(fromVersionId: string, toVersionId: string, user: AuthUser) {
        const [from, to] = await Promise.all([this.drafts.findVersion(fromVersionId), this.drafts.findVersion(toVersionId)]);
        if (from.unitId !== to.unitId) throw new RpcBadRequestException(InventoryErrors.COMPARE_OTHER_UNIT);
        assertUnitAccess(user, from.unitId);
        const canSensitive = hasPermission(user, SENSITIVE_PERM);
        const [a, b] = await Promise.all([this.versionContent(from.id), this.versionContent(to.id)]);
        const same = (x: unknown, y: unknown) => JSON.stringify(x ?? null) === JSON.stringify(y ?? null);

        const contexts = await Promise.all(
            INVENTORY_CONTEXTS.map(async (def) => {
                const hidden = new Set(canSensitive ? [] : SENSITIVE_FIELDS[def.context]);
                const visible = (attrs: Record<string, any>) => Object.fromEntries(Object.entries(attrs ?? {}).filter(([k]) => !hidden.has(k)));

                const answers = def.questions
                    .map((q) => {
                        const x = a.answers.find((r) => r.context === def.context && r.questionCode === q.code);
                        const y = b.answers.find((r) => r.context === def.context && r.questionCode === q.code);
                        return {
                            questionCode: q.code,
                            label: q.label,
                            from: x ? { answer: x.answer, justification: x.justification } : null,
                            to: y ? { answer: y.answer, justification: y.justification } : null,
                        };
                    })
                    .filter((d) => !same(d.from, d.to));

                const sa = a.states.find((s) => s.context === def.context);
                const sb = b.states.find((s) => s.context === def.context);
                const notApplicable =
                    !!sa?.notApplicable === !!sb?.notApplicable && (sa?.justification ?? null) === (sb?.justification ?? null)
                        ? null
                        : {
                              from: { notApplicable: !!sa?.notApplicable, justification: sa?.justification ?? null },
                              to: { notApplicable: !!sb?.notApplicable, justification: sb?.justification ?? null },
                          };

                const ia = a.items(def.context);
                const ib = b.items(def.context);
                const added = [...ib.entries()].filter(([k]) => !ia.has(k)).map(([key, i]) => ({ key, label: i.label, attributes: visible(i.attributes) }));
                const removed = [...ia.entries()].filter(([k]) => !ib.has(k)).map(([key, i]) => ({ key, label: i.label, attributes: visible(i.attributes) }));
                const changed = [...ib.entries()]
                    .filter(([k]) => ia.has(k))
                    .map(([key, i]) => {
                        const before = ia.get(key).attributes;
                        const fields = def.fields
                            .filter((f) => !hidden.has(f.key) && !same(before?.[f.key], i.attributes?.[f.key]))
                            .map((f) => ({ field: f.key, label: f.label, from: before?.[f.key] ?? null, to: i.attributes?.[f.key] ?? null }));
                        return { key, label: i.label, fields };
                    })
                    .filter((c) => c.fields.length);

                const labelSource = [
                    ...added.map((x) => x.attributes),
                    ...removed.map((x) => x.attributes),
                    ...changed.flatMap((c) => c.fields.flatMap((f) => [{ [f.field]: f.from }, { [f.field]: f.to }])),
                ];
                return {
                    context: def.context,
                    title: def.title,
                    changed: answers.length > 0 || !!notApplicable || added.length > 0 || removed.length > 0 || changed.length > 0,
                    answers,
                    notApplicable,
                    items: { added, removed, changed },
                    catalogLabels: await this.labels(def, labelSource),
                };
            }),
        );
        return { from: this.versionView(from), to: this.versionView(to), contexts };
    }

    /** Contenido crudo de una versión indexado para comparar (clave estable por contexto). */
    private async versionContent(versionId: string) {
        const [answers, states, records, lans, links] = await Promise.all([
            this.answers.findBy({ versionId }),
            this.states.findBy({ versionId }),
            this.records.find({ where: { versionId }, relations: { equipment: true } }),
            this.lans.findBy({ versionId }),
            this.links.findBy({ versionId }),
        ]);
        type Entry = { label: string; attributes: Record<string, any> };
        const items = (context: InventoryContext): Map<string, Entry> => {
            const map = new Map<string, Entry>();
            if (context === InventoryContext.RED_LAN) {
                // Agregados sin identidad propia: categoría + estado (con ordinal si se repite)
                for (const l of lans) {
                    const base = `${l.attributes?.categoryId ?? ''}|${l.attributes?.statusId ?? ''}`;
                    let key = base;
                    for (let n = 2; map.has(key); n++) key = `${base}#${n}`;
                    map.set(key, { label: 'Agregado LAN', attributes: l.attributes });
                }
            } else if (context === InventoryContext.SERVICIOS_INTERNET) {
                for (const l of links) map.set(l.linkIdentifier, { label: l.linkIdentifier, attributes: l.attributes });
            } else {
                for (const r of records.filter((x) => x.context === context)) map.set(r.equipmentId, { label: r.equipment.code, attributes: r.attributes });
            }
            return map;
        };
        return { answers, states, items };
    }

    /** INI-01: indicadores calculados solo sobre unidades autorizadas. */
    async dashboard(user: AuthUser, unitId?: string) {
        const scope = scopedUnitIds(user);
        if (unitId) assertUnitAccess(user, unitId);
        const unitIds = unitId ? [unitId] : scope;
        if (unitIds !== null && !unitIds.length) return { inventoriesByStatus: {}, equipmentByContext: {}, averageProgress: 0, units: 0 };

        const vq = this.versions
            .createQueryBuilder('v')
            .innerJoin(InventoryORM, 'i', 'i.draft_version_id = v.id OR (i.draft_version_id IS NULL AND i.current_version_id = v.id)')
            .select('v.status', 'status')
            .addSelect('COUNT(*)', 'count')
            .addSelect('AVG(v.progress)', 'avg')
            .groupBy('v.status');
        if (unitIds) vq.where('v.unit_id IN (:...unitIds)', { unitIds });
        const byStatus = await vq.getRawMany();

        const eq = this.equipment.createQueryBuilder('e').select('e.context', 'context').addSelect('COUNT(*)', 'count').groupBy('e.context');
        if (unitIds) eq.where('e.unit_id IN (:...unitIds)', { unitIds });
        const byContext = await eq.getRawMany();

        const totalInv = byStatus.reduce((s, r) => s + Number(r.count), 0);
        const avg = totalInv ? byStatus.reduce((s, r) => s + Number(r.avg) * Number(r.count), 0) / totalInv : 0;
        return {
            units: unitIds ? unitIds.length : null,
            inventoriesByStatus: Object.fromEntries(byStatus.map((r) => [r.status, Number(r.count)])),
            equipmentByContext: Object.fromEntries(byContext.map((r) => [r.context, Number(r.count)])),
            averageProgress: Math.round(avg * 100) / 100,
        };
    }

    // ---------------------------------------------------------------- helpers

    async validateAttributes(def: ContextDefinition, input: Record<string, any>) {
        const { clean, errors } = sanitizeAttributes(def, input);
        const items = await this.catalog.itemsByIds(catalogIdsOf(def, clean));
        const all: FieldError[] = [...errors, ...validateCatalogRefs(def, clean, items)];
        if (all.length) throw new RpcBadRequestException(InventoryErrors.ATTRIBUTES_INVALID, all);
        return clean;
    }

    async enabledDefinition(unitId: string, context: InventoryContext) {
        const def = getContextDefinition(context);
        if (!def) throw new RpcBadRequestException('Contexto no reconocido');
        const enabled = await this.organization.enabledContexts(unitId);
        if (!enabled.includes(context)) throw new RpcUnprocessableException(InventoryErrors.CONTEXT_DISABLED);
        return def;
    }

    /** INV-06 AW: el enlace asociado debe existir en Servicios de Internet (INV-08) de la misma versión. */
    async assertLinkRefs(em: EntityManager, versionId: string, def: ContextDefinition, rows: Record<string, any>[]) {
        const refs = rows.flatMap((r) => linkRefsOf(def, r));
        if (!refs.length) return;
        const known = new Set((await em.findBy(InternetLinkORM, { versionId })).map((l) => l.linkIdentifier));
        const errors: FieldError[] = refs
            .filter((r) => !known.has(r.value))
            .map((r) => ({ field: r.field.key, label: r.field.label, cause: `"${r.value}" no es un enlace registrado en Servicios de Internet` }));
        if (errors.length) throw new RpcBadRequestException(InventoryErrors.INTERNET_LINK_UNKNOWN, errors);
    }

    /** Al cambiar la identificación de un enlace, los firewalls del borrador que lo referencian se actualizan. */
    private async renameLinkRefs(em: EntityManager, versionId: string, from: string, to: string) {
        for (const def of INVENTORY_CONTEXTS) {
            for (const f of def.fields.filter((x) => x.type === 'internet-link')) {
                await em
                    .createQueryBuilder()
                    .update(EquipmentRecordORM)
                    .set({ attributes: () => `jsonb_set(attributes, '{${f.key}}', to_jsonb(CAST(:to AS text)))` })
                    .where('version_id = :versionId AND context = :context', { versionId, context: def.context })
                    .andWhere(`attributes->>'${f.key}' = :from`, { from })
                    .setParameter('to', to)
                    .execute();
            }
        }
    }

    private async labels(def: ContextDefinition, attrs: Record<string, any>[]) {
        const items = await this.catalog.itemsByIds(attrs.flatMap((a) => catalogIdsOf(def, a)));
        return Object.fromEntries(Object.values(items).map((i) => [i.id, i.name]));
    }

    versionView(v: InventoryVersionORM) {
        return {
            id: v.id,
            unitId: v.unitId,
            number: v.number,
            status: v.status,
            progress: v.progress,
            rowVersion: v.rowVersion,
            basedOnVersionId: v.basedOnVersionId,
            createdAt: v.createdAt,
            updatedAt: v.updatedAt,
            createdByUsername: v.createdByUsername,
            submittedAt: v.submittedAt,
            submittedByUsername: v.submittedByUsername,
            reviewedAt: v.reviewedAt,
            reviewedByUsername: v.reviewedByUsername,
        };
    }
}
