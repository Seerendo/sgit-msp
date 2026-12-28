import { Inject, Injectable } from '@nestjs/common';
import { INVENTORY_SENSITIVE_PERMISSION } from '../../domain/constants/access';
import {
    getContextDefinition,
    hasEquipmentCode,
    INVENTORY_CONTEXTS,
    InventoryContext,
    SENSITIVE_FIELDS,
} from '../../domain/constants/inventory-contexts';
import type { ContextDefinition } from '../../domain/constants/inventory-contexts';
import { EvaluationAnswer, InventoryVersionStatus } from '../../domain/constants/inventory-status';
import type { EquipmentOrigin } from '../../domain/constants/inventory-status';
import { AUDIT_LOG } from '../../domain/interfaces/audit-log.interface';
import type { AuditLog } from '../../domain/interfaces/audit-log.interface';
import { ORGANIZATION_DIRECTORY } from '../../domain/interfaces/directory.interface';
import type { OrganizationDirectory } from '../../domain/interfaces/directory.interface';
import type { Attributes, ContextState, EvaluationAnswerRecord, ReviewObservation } from '../../domain/interfaces/inventory.interface';
import { INVENTORY_REPOSITORY } from '../../domain/interfaces/inventory.repository.interface';
import type { InventoryRepository, InventoryTransaction } from '../../domain/interfaces/inventory.repository.interface';
import { linkRefsOf } from '../../domain/services/attributes';
import type { FieldError } from '../../domain/services/attributes';
import type { InventoryProgress } from '../../domain/services/progress';
import { maskSensitive, stripSensitive } from '../../domain/services/sensitive-fields';
import type { AuthUser } from 'lib/dto/auth-user.interface';
import { ErrorMessage } from 'lib/errors/error-message.enum';
import { rpcError, toRpcException } from 'lib/errors/rpc-error.helper';
import type {
    CreateEquipmentDto,
    CreateGroupedEquipmentDto,
    CreateSubmissionDto,
    UpdateEquipmentDto,
    UpdateEvaluationDto,
    UpdateInternetLinkDto,
    UpdateLanDto,
    VersionedContextDto,
} from '../dtos/inventory.dto';
import type { RequestContext } from '../interfaces/request-context.interface';
import { toVersionView } from '../mappers/version-view.mapper';
import type { VersionView } from '../mappers/version-view.mapper';
import { assertUnitAccess, hasPermission } from './access';
import { CatalogLookupService } from './catalog-lookup.service';
import { DraftService } from './draft.service';
import { ProgressService } from './progress.service';

const LOCATION = 'InventoryService';

export interface InventorySummary {
    unitId: string;
    enabledContexts: InventoryContext[];
    draft: VersionView | null;
    current: VersionView | null;
    progress: InventoryProgress | null;
    observations: ReviewObservation[];
}

export interface EvaluationView {
    versionId?: string;
    rowVersion?: number;
    answers: EvaluationAnswerRecord[];
    state: ContextState | null;
}

export interface EquipmentListView {
    versionId: string | null;
    status?: InventoryVersionStatus;
    rowVersion?: number;
    items: Record<string, unknown>[];
    catalogLabels: Record<string, string>;
}

export interface PersistedEquipment {
    rowVersion: number;
    created: { id: string; equipmentId: string; code: string }[];
    quantity: number;
}

export interface EquipmentBatch {
    unitId: string;
    definition: ContextDefinition;
    rows: Attributes[];
    rowVersion?: number;
    origin: EquipmentOrigin;
}

/** Registro del inventario de una unidad sobre su borrador (INV-00 … INV-09). */
@Injectable()
export class InventoryService {
    constructor(
        @Inject(INVENTORY_REPOSITORY) private readonly inventoryRepository: InventoryRepository,
        @Inject(ORGANIZATION_DIRECTORY) private readonly organizationDirectory: OrganizationDirectory,
        @Inject(AUDIT_LOG) private readonly auditLog: AuditLog,
        private readonly draftService: DraftService,
        private readonly progressService: ProgressService,
        private readonly catalogLookup: CatalogLookupService,
    ) {}

    contextsDefinition(): ContextDefinition[] {
        return INVENTORY_CONTEXTS;
    }

    // INV-00: pendientes, contextos habilitados y última versión aprobada
    async summary(unitId: string, context: RequestContext): Promise<InventorySummary> {
        try {
            assertUnitAccess(context, unitId, LOCATION, 'summary');
            const inventory = await this.inventoryRepository.findOrCreateInventory(unitId);
            const enabled = await this.organizationDirectory.findEnabledContexts(unitId, context.requestId);
            const [draft, current] = await Promise.all([
                inventory.draftVersionId ? this.inventoryRepository.findVersion(inventory.draftVersionId) : null,
                inventory.currentVersionId ? this.inventoryRepository.findVersion(inventory.currentVersionId) : null,
            ]);
            const working = draft ?? current;
            return {
                unitId,
                enabledContexts: enabled,
                draft: draft ? toVersionView(draft) : null,
                current: current ? toVersionView(current) : null,
                progress: working ? await this.progressService.compute(working.id, enabled, context.requestId) : null,
                observations: draft ? await this.inventoryRepository.findObservations(draft.id) : [],
            };
        } catch (error) {
            throw toRpcException(error, LOCATION, 'summary');
        }
    }

    async openDraft(unitId: string, context: RequestContext): Promise<VersionView> {
        try {
            const actor = assertUnitAccess(context, unitId, LOCATION, 'openDraft');
            return toVersionView(
                await this.inventoryRepository.transaction((transaction) => this.draftService.open(transaction, unitId, actor, context.requestId)),
            );
        } catch (error) {
            throw toRpcException(error, LOCATION, 'openDraft');
        }
    }

    // INV-01/02/05/06: evaluación general Sí / No / No aplica
    async saveEvaluation(data: UpdateEvaluationDto, context: RequestContext): Promise<{ rowVersion: number }> {
        try {
            const actor = assertUnitAccess(context, data.unitId, LOCATION, 'saveEvaluation');
            const definition = await this.enabledDefinition(data.unitId, data.context, context.requestId);
            for (const answer of data.answers) {
                if (!definition.questions.some((question) => question.code === answer.questionCode))
                    throw rpcError(ErrorMessage.INVALID_QUESTION, LOCATION, 'saveEvaluation', [answer.questionCode]);
                if (answer.answer === EvaluationAnswer.NA && !answer.justification?.trim())
                    throw rpcError(ErrorMessage.NA_JUSTIFICATION, LOCATION, 'saveEvaluation', [answer.questionCode]);
            }
            if (data.notApplicable && !data.notApplicableJustification?.trim())
                throw rpcError(ErrorMessage.NA_JUSTIFICATION, LOCATION, 'saveEvaluation');

            return await this.inventoryRepository.transaction(async (transaction) => {
                const draft = await this.draftService.lockEditable(transaction, data.unitId, data.rowVersion);
                for (const answer of data.answers) {
                    await transaction.upsertAnswer({
                        versionId: draft.id,
                        context: definition.context,
                        questionCode: answer.questionCode,
                        answer: answer.answer,
                        justification: answer.justification?.trim() || null,
                    });
                }
                if (data.notApplicable !== undefined) {
                    await transaction.upsertContextState({
                        versionId: draft.id,
                        context: definition.context,
                        notApplicable: data.notApplicable,
                        justification: data.notApplicableJustification?.trim() || null,
                    });
                }
                const rowVersion = await this.draftService.touch(transaction, draft);
                void this.audit(context.requestId, actor, data.unitId, 'EVALUATION_SAVED', 'inventory_version', draft.id, undefined, {
                    context: definition.context,
                    answers: data.answers,
                });
                return { rowVersion };
            });
        } catch (error) {
            throw toRpcException(error, LOCATION, 'saveEvaluation');
        }
    }

    async evaluation(query: VersionedContextDto, context: RequestContext): Promise<EvaluationView> {
        try {
            assertUnitAccess(context, query.unitId, LOCATION, 'evaluation');
            const version = await this.draftService.resolve(query.unitId, query.version ?? 'draft');
            if (!version) return { answers: [], state: null };
            const [answers, state] = await Promise.all([
                this.inventoryRepository.findAnswers(version.id, query.context),
                this.inventoryRepository.findContextState(version.id, query.context),
            ]);
            return { versionId: version.id, rowVersion: version.rowVersion, answers, state };
        } catch (error) {
            throw toRpcException(error, LOCATION, 'evaluation');
        }
    }

    // Registros de un contexto en la versión indicada, con nombres de catálogo y campos sensibles enmascarados (RN-15)
    async listEquipment(query: VersionedContextDto, context: RequestContext): Promise<EquipmentListView> {
        try {
            assertUnitAccess(context, query.unitId, LOCATION, 'listEquipment');
            const definition = getContextDefinition(query.context);
            const version = await this.draftService.resolve(query.unitId, query.version ?? 'draft');
            if (!version) return { versionId: null, items: [], catalogLabels: {} };

            let items: { attributes: Attributes; [key: string]: unknown }[];
            if (query.context === InventoryContext.RED_LAN) {
                items = (await this.inventoryRepository.findLanAggregates(version.id)).map((lan) => ({ id: lan.id, attributes: lan.attributes }));
            } else if (query.context === InventoryContext.SERVICIOS_INTERNET) {
                items = (await this.inventoryRepository.findInternetLinks(version.id)).map((link) => ({
                    id: link.id,
                    linkIdentifier: link.linkIdentifier,
                    attributes: link.attributes,
                }));
            } else {
                items = (await this.inventoryRepository.findRecords(version.id, query.context)).map((record) => ({
                    id: record.id,
                    equipmentId: record.equipmentId,
                    code: record.equipment.code,
                    origin: record.equipment.origin,
                    attributes: record.attributes,
                    updatedAt: record.updatedAt,
                }));
            }
            const allowed = hasPermission(context, INVENTORY_SENSITIVE_PERMISSION);
            const masked = items.map((item) => ({ ...item, attributes: maskSensitive(item.attributes, SENSITIVE_FIELDS[query.context], allowed) }));
            const catalogLabels = await this.catalogLookup.labels(
                definition,
                masked.map((item) => item.attributes),
                context.requestId,
            );
            return { versionId: version.id, status: version.status, rowVersion: version.rowVersion, items: masked, catalogLabels };
        } catch (error) {
            throw toRpcException(error, LOCATION, 'listEquipment');
        }
    }

    // INV-03/04/06/07: registro individual
    async createEquipment(data: CreateEquipmentDto, context: RequestContext): Promise<PersistedEquipment> {
        const code = data.attributes.code;
        const serialNumber = data.attributes.serialNumber;
        return this.createGrouped(
            {
                unitId: data.unitId,
                context: data.context,
                common: data.attributes,
                items: [
                    {
                        code: typeof code === 'string' || typeof code === 'number' ? String(code) : '',
                        serialNumber: typeof serialNumber === 'string' ? serialNumber : undefined,
                    },
                ],
                rowVersion: data.rowVersion,
            },
            context,
            'MANUAL',
        );
    }

    // INV-09 / RN-09: registro agrupado, un bien por código; valida todos antes de guardar (atómico)
    async createGrouped(data: CreateGroupedEquipmentDto, context: RequestContext, origin: EquipmentOrigin = 'AGRUPADO'): Promise<PersistedEquipment> {
        try {
            assertUnitAccess(context, data.unitId, LOCATION, 'createGrouped');
            const definition = await this.enabledDefinition(data.unitId, data.context, context.requestId);
            if (!hasEquipmentCode(definition)) throw rpcError(ErrorMessage.CONTEXT_KIND, LOCATION, 'createGrouped');

            const codes = data.items.map((item) => item.code.trim());
            if (!codes.length || codes.some((code) => !code)) throw rpcError(ErrorMessage.EQUIPMENT_CODE_REQUIRED, LOCATION, 'createGrouped');
            const repeated = codes.filter((code, index) => codes.indexOf(code) !== index);
            if (repeated.length) throw rpcError(ErrorMessage.DUPLICATE_IN_BATCH, LOCATION, 'createGrouped', { codes: [...new Set(repeated)] });

            const rows = await Promise.all(
                data.items.map((item) =>
                    this.catalogLookup.validAttributes(
                        definition,
                        { ...data.common, code: item.code.trim(), ...(item.serialNumber !== undefined ? { serialNumber: item.serialNumber } : {}) },
                        context.requestId,
                    ),
                ),
            );
            return await this.inventoryRepository.transaction((transaction) =>
                this.persistEquipment(transaction, { unitId: data.unitId, definition, rows, rowVersion: data.rowVersion, origin }, context),
            );
        } catch (error) {
            throw toRpcException(error, LOCATION, 'createGrouped');
        }
    }

    // Inserta bienes ya validados en el borrador: un id invariable por código (RN-08/09/11)
    async persistEquipment(transaction: InventoryTransaction, batch: EquipmentBatch, context: RequestContext): Promise<PersistedEquipment> {
        const actor = assertUnitAccess(context, batch.unitId, LOCATION, 'persistEquipment');
        const { definition } = batch;
        // RN-15: sin permiso sensible no se graban campos sensibles
        const rows = hasPermission(context, INVENTORY_SENSITIVE_PERMISSION)
            ? batch.rows
            : batch.rows.map((row) => stripSensitive(row, SENSITIVE_FIELDS[definition.context]));
        const codes = rows.map((row) => String(row.code));

        const draft = await this.draftService.lockEditable(transaction, batch.unitId, batch.rowVersion);
        const gate = definition.equipmentEnabledWhen;
        if (gate && (await transaction.findAnswer(draft.id, gate.question))?.answer !== gate.answer) {
            throw rpcError(ErrorMessage.FIREWALL_DISABLED, LOCATION, 'persistEquipment');
        }
        const taken = await transaction.findEquipmentByCodes(batch.unitId, codes);
        if (taken.length)
            throw rpcError(ErrorMessage.DUPLICATE_CODE, LOCATION, 'persistEquipment', { codes: taken.map((equipment) => equipment.code) });
        await this.assertLinkRefs(transaction, draft.id, definition, rows);

        const created: PersistedEquipment['created'] = [];
        for (const attributes of rows) {
            const equipment = await transaction.createEquipment({
                unitId: batch.unitId,
                context: definition.context,
                ownerId: String(attributes.ownerId),
                code: String(attributes.code),
                origin: batch.origin,
                createdBy: actor.sub,
            });
            const id = await transaction.createRecord({
                versionId: draft.id,
                equipmentId: equipment.id,
                context: definition.context,
                attributes,
                updatedBy: actor.sub,
            });
            created.push({ id, equipmentId: equipment.id, code: equipment.code });
        }
        const rowVersion = await this.draftService.touch(transaction, draft);
        const action = batch.origin === 'IMPORTACION' ? 'EQUIPMENT_IMPORTED' : created.length > 1 ? 'EQUIPMENT_CREATED_GROUPED' : 'EQUIPMENT_CREATED';
        void this.audit(
            context.requestId,
            actor,
            batch.unitId,
            action,
            'equipment',
            created.length === 1 ? created[0].equipmentId : undefined,
            undefined,
            {
                context: definition.context,
                codes,
            },
        );
        return { rowVersion, created, quantity: created.length };
    }

    // Actualiza las características de un equipo en el borrador; su id no cambia (RN-08)
    async updateEquipment(data: UpdateEquipmentDto, context: RequestContext): Promise<{ rowVersion: number }> {
        try {
            const actor = assertUnitAccess(context, data.unitId, LOCATION, 'updateEquipment');
            return await this.inventoryRepository.transaction(async (transaction) => {
                const draft = await this.draftService.lockEditable(transaction, data.unitId, data.rowVersion);
                const record = await transaction.findRecord(data.recordId, draft.id);
                if (!record) throw rpcError(ErrorMessage.RECORD_NOT_FOUND, LOCATION, 'updateEquipment');
                const definition = getContextDefinition(record.context);

                // Campos sensibles: sin permiso se conservan los valores existentes
                const incoming = hasPermission(context, INVENTORY_SENSITIVE_PERMISSION)
                    ? data.attributes
                    : stripSensitive(data.attributes, SENSITIVE_FIELDS[record.context]);
                const attributes = await this.catalogLookup.validAttributes(definition, { ...record.attributes, ...incoming }, context.requestId);
                await this.assertLinkRefs(transaction, draft.id, definition, [attributes]);

                const code = String(attributes.code);
                if (code !== record.equipment.code) {
                    const [taken] = await transaction.findEquipmentByCodes(data.unitId, [code]);
                    if (taken && taken.id !== record.equipmentId)
                        throw rpcError(ErrorMessage.DUPLICATE_CODE, LOCATION, 'updateEquipment', { codes: [code] });
                }
                await transaction.updateEquipment(record.equipmentId, { code, ownerId: String(attributes.ownerId) });
                await transaction.updateRecordAttributes(record.id, attributes, actor.sub);
                const rowVersion = await this.draftService.touch(transaction, draft);
                void this.audit(
                    context.requestId,
                    actor,
                    data.unitId,
                    'EQUIPMENT_UPDATED',
                    'equipment',
                    record.equipmentId,
                    record.attributes,
                    attributes,
                );
                return { rowVersion };
            });
        } catch (error) {
            throw toRpcException(error, LOCATION, 'updateEquipment');
        }
    }

    // INV-05: reemplaza el conjunto de agregados LAN del borrador
    async saveLan(data: UpdateLanDto, context: RequestContext): Promise<{ rowVersion: number }> {
        try {
            const actor = assertUnitAccess(context, data.unitId, LOCATION, 'saveLan');
            const definition = await this.enabledDefinition(data.unitId, InventoryContext.RED_LAN, context.requestId);
            const aggregates = await Promise.all(
                data.aggregates.map((aggregate) => this.catalogLookup.validAttributes(definition, aggregate, context.requestId)),
            );
            return await this.inventoryRepository.transaction(async (transaction) => {
                const draft = await this.draftService.lockEditable(transaction, data.unitId, data.rowVersion);
                await transaction.replaceLanAggregates(draft.id, aggregates);
                const rowVersion = await this.draftService.touch(transaction, draft);
                void this.audit(context.requestId, actor, data.unitId, 'LAN_SAVED', 'inventory_version', draft.id, undefined, { aggregates });
                return { rowVersion };
            });
        } catch (error) {
            throw toRpcException(error, LOCATION, 'saveLan');
        }
    }

    // INV-08: alta o edición de un enlace (identificación única por unidad)
    async saveInternetLink(data: UpdateInternetLinkDto, context: RequestContext): Promise<{ id: string; rowVersion: number }> {
        try {
            const actor = assertUnitAccess(context, data.unitId, LOCATION, 'saveInternetLink');
            const definition = await this.enabledDefinition(data.unitId, InventoryContext.SERVICIOS_INTERNET, context.requestId);
            return await this.inventoryRepository.transaction(async (transaction) => {
                const draft = await this.draftService.lockEditable(transaction, data.unitId, data.rowVersion);
                const existing = data.linkId ? await transaction.findInternetLink(data.linkId, draft.id) : null;
                if (data.linkId && !existing) throw rpcError(ErrorMessage.RECORD_NOT_FOUND, LOCATION, 'saveInternetLink');
                const incoming = hasPermission(context, INVENTORY_SENSITIVE_PERMISSION)
                    ? data.attributes
                    : stripSensitive(data.attributes, SENSITIVE_FIELDS[definition.context]);
                const attributes = await this.catalogLookup.validAttributes(
                    definition,
                    { ...(existing?.attributes ?? {}), ...incoming },
                    context.requestId,
                );
                const identifier = typeof attributes.linkIdentifier === 'string' ? attributes.linkIdentifier : '';
                if (!identifier) throw rpcError(ErrorMessage.LINK_IDENTIFIER_REQUIRED, LOCATION, 'saveInternetLink');

                const duplicate = (await transaction.findInternetLinks(draft.id)).find((link) => link.linkIdentifier === identifier);
                if (duplicate && duplicate.id !== existing?.id) throw rpcError(ErrorMessage.DUPLICATE_LINK, LOCATION, 'saveInternetLink');
                let id: string;
                if (existing) {
                    id = existing.id;
                    await transaction.updateInternetLink(existing.id, identifier, attributes);
                    // Los firewalls del borrador que referencian el enlace siguen apuntando a él
                    if (existing.linkIdentifier !== identifier)
                        await transaction.renameLinkReferences(draft.id, linkReferenceFields(), existing.linkIdentifier, identifier);
                } else {
                    id = (await transaction.createInternetLink(draft.id, identifier, attributes)).id;
                }
                const rowVersion = await this.draftService.touch(transaction, draft);
                void this.audit(
                    context.requestId,
                    actor,
                    data.unitId,
                    existing ? 'INTERNET_LINK_UPDATED' : 'INTERNET_LINK_CREATED',
                    'internet_link',
                    id,
                    existing?.attributes,
                    attributes,
                );
                return { id, rowVersion };
            });
        } catch (error) {
            throw toRpcException(error, LOCATION, 'saveInternetLink');
        }
    }

    // INV-00: enviar a revisión; se bloquea el envío incompleto
    async submit(data: CreateSubmissionDto, context: RequestContext): Promise<VersionView> {
        try {
            const actor = assertUnitAccess(context, data.unitId, LOCATION, 'submit');
            const enabled = await this.organizationDirectory.findEnabledContexts(data.unitId, context.requestId);
            return await this.inventoryRepository.transaction(async (transaction) => {
                const draft = await this.draftService.lockEditable(transaction, data.unitId, data.rowVersion);
                const result = await this.progressService.compute(draft.id, enabled, context.requestId);
                const incomplete = result.contexts.filter((item) => item.enabled && item.pending.length);
                if (incomplete.length) {
                    throw rpcError(
                        ErrorMessage.INCOMPLETE,
                        LOCATION,
                        'submit',
                        incomplete.map((item) => ({ context: item.context, title: item.title, pending: item.pending })),
                    );
                }
                await transaction.updateVersion(draft.id, {
                    status: InventoryVersionStatus.PENDIENTE_REVISION,
                    enabledContexts: enabled,
                    progress: result.progress,
                    submitted: { by: actor.sub, username: actor.username },
                });
                void this.audit(context.requestId, actor, data.unitId, 'INVENTORY_SUBMITTED', 'inventory_version', draft.id, undefined, {
                    number: draft.number,
                });
                return toVersionView(await transaction.getVersion(draft.id));
            });
        } catch (error) {
            throw toRpcException(error, LOCATION, 'submit');
        }
    }

    // Definición del contexto, que debe estar habilitado para la unidad
    async enabledDefinition(unitId: string, context: InventoryContext, requestId: string): Promise<ContextDefinition> {
        const enabled = await this.organizationDirectory.findEnabledContexts(unitId, requestId);
        if (!enabled.includes(context)) throw rpcError(ErrorMessage.CONTEXT_DISABLED, LOCATION, 'enabledDefinition');
        return getContextDefinition(context);
    }

    // INV-06 AW: el enlace asociado debe existir en Servicios de Internet (INV-08) de la misma versión
    private async assertLinkRefs(
        transaction: InventoryTransaction,
        versionId: string,
        definition: ContextDefinition,
        rows: Attributes[],
    ): Promise<void> {
        const references = rows.flatMap((row) => linkRefsOf(definition, row));
        if (!references.length) return;
        const known = new Set((await transaction.findInternetLinks(versionId)).map((link) => link.linkIdentifier));
        const errors: FieldError[] = references
            .filter((reference) => !known.has(reference.value))
            .map((reference) => ({
                field: reference.field.key,
                label: reference.field.label,
                cause: `"${reference.value}" no es un enlace registrado en Servicios de Internet`,
            }));
        if (errors.length) throw rpcError(ErrorMessage.INTERNET_LINK_UNKNOWN, LOCATION, 'assertLinkRefs', errors);
    }

    private audit(
        requestId: string,
        actor: AuthUser,
        unitId: string,
        action: string,
        entity: string,
        entityId: string | undefined,
        before: Record<string, unknown> | undefined,
        after: Record<string, unknown>,
    ): Promise<void> {
        return this.auditLog.record(requestId, {
            action,
            entity,
            entityId,
            unitId,
            actorId: actor.sub,
            actorUsername: actor.username,
            before,
            after,
        });
    }
}

// Campos de todos los contextos que referencian un enlace de Servicios de Internet
const linkReferenceFields = (): { context: InventoryContext; field: string }[] =>
    INVENTORY_CONTEXTS.flatMap((definition) =>
        definition.fields.filter((field) => field.type === 'internet-link').map((field) => ({ context: definition.context, field: field.key })),
    );
