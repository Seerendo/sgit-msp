import { Inject, Injectable } from '@nestjs/common';
import { INVENTORY_SENSITIVE_PERMISSION } from '../../domain/constants/access';
import { INVENTORY_CONTEXTS, InventoryContext, SENSITIVE_FIELDS } from '../../domain/constants/inventory-contexts';
import type { Attributes, ContextState, EvaluationAnswerRecord, ReviewObservation } from '../../domain/interfaces/inventory.interface';
import { INVENTORY_REPOSITORY } from '../../domain/interfaces/inventory.repository.interface';
import type { InventoryRepository } from '../../domain/interfaces/inventory.repository.interface';
import { round2 } from '../../domain/services/text';
import { maskSensitive } from '../../domain/services/sensitive-fields';
import { diffVersions } from '../../domain/services/version-diff';
import type { ContextDiff } from '../../domain/services/version-diff';
import { ErrorMessage } from 'lib/errors/error-message.enum';
import { rpcError, toRpcException } from 'lib/errors/rpc-error.helper';
import type { RequestContext } from '../interfaces/request-context.interface';
import { toVersionView } from '../mappers/version-view.mapper';
import type { VersionView } from '../mappers/version-view.mapper';
import { assertUnitAccess, hasPermission, unitScopeOf } from './access';
import { CatalogLookupService } from './catalog-lookup.service';
import { DraftService } from './draft.service';

const LOCATION = 'VersionService';

export interface VersionListItem extends VersionView {
    isCurrent: boolean;
    isDraft: boolean;
}

export interface VersionDetail {
    version: VersionView;
    contexts: {
        context: InventoryContext;
        title: string;
        answers: EvaluationAnswerRecord[];
        state: ContextState | null;
        items: { id: string; attributes: Attributes; equipmentId?: string; code?: string }[];
        catalogLabels: Record<string, string>;
    }[];
    observations: ReviewObservation[];
}

export interface VersionComparison {
    from: VersionView;
    to: VersionView;
    contexts: (Omit<ContextDiff, 'labelSource'> & { catalogLabels: Record<string, string> })[];
}

export interface Dashboard {
    units: number | null;
    inventoriesByStatus: Record<string, number>;
    equipmentByContext: Record<string, number>;
    averageProgress: number;
}

/** Historial de versiones (HIS-01) e indicadores (INI-01). */
@Injectable()
export class VersionService {
    constructor(
        @Inject(INVENTORY_REPOSITORY) private readonly inventoryRepository: InventoryRepository,
        private readonly draftService: DraftService,
        private readonly catalogLookup: CatalogLookupService,
    ) {}

    // HIS-01: versiones de la unidad, la más reciente primero
    async list(unitId: string, context: RequestContext): Promise<VersionListItem[]> {
        try {
            assertUnitAccess(context, unitId, LOCATION, 'list');
            const [versions, inventory] = await Promise.all([
                this.inventoryRepository.findVersions(unitId),
                this.inventoryRepository.findOrCreateInventory(unitId),
            ]);
            return versions.map((version) => ({
                ...toVersionView(version),
                isCurrent: version.id === inventory.currentVersionId,
                isDraft: version.id === inventory.draftVersionId,
            }));
        } catch (error) {
            throw toRpcException(error, LOCATION, 'list');
        }
    }

    // Detalle completo de una versión, para revisión, historial y comparación
    async detail(versionId: string, context: RequestContext): Promise<VersionDetail> {
        try {
            const version = await this.draftService.find(versionId);
            assertUnitAccess(context, version.unitId, LOCATION, 'detail');
            const allowed = hasPermission(context, INVENTORY_SENSITIVE_PERMISSION);
            const [content, observations] = await Promise.all([
                this.inventoryRepository.findVersionContent(versionId),
                this.inventoryRepository.findObservations(versionId),
            ]);
            const contexts = await Promise.all(
                INVENTORY_CONTEXTS.map(async (definition) => {
                    const rows =
                        definition.context === InventoryContext.RED_LAN
                            ? content.lans.map((lan) => ({ id: lan.id, attributes: lan.attributes }))
                            : definition.context === InventoryContext.SERVICIOS_INTERNET
                              ? content.links.map((link) => ({ id: link.id, attributes: link.attributes }))
                              : content.records
                                    .filter((record) => record.context === definition.context)
                                    .map((record) => ({
                                        id: record.id,
                                        equipmentId: record.equipmentId,
                                        code: record.equipment.code,
                                        attributes: record.attributes,
                                    }));
                    const items = rows.map((row) => ({
                        ...row,
                        attributes: maskSensitive(row.attributes, SENSITIVE_FIELDS[definition.context], allowed),
                    }));
                    return {
                        context: definition.context,
                        title: definition.title,
                        answers: content.answers.filter((answer) => answer.context === definition.context),
                        state: content.states.find((state) => state.context === definition.context) ?? null,
                        items,
                        catalogLabels: await this.catalogLookup.labels(
                            definition,
                            items.map((item) => item.attributes),
                            context.requestId,
                        ),
                    };
                }),
            );
            return { version: toVersionView(version), contexts, observations };
        } catch (error) {
            throw toRpcException(error, LOCATION, 'detail');
        }
    }

    // HIS-01 "Comparar": sin permiso sensible, los campos protegidos no se comparan ni se devuelven (RN-15)
    async compare(fromVersionId: string, toVersionId: string, context: RequestContext): Promise<VersionComparison> {
        try {
            const [from, to] = await Promise.all([this.draftService.find(fromVersionId), this.draftService.find(toVersionId)]);
            if (from.unitId !== to.unitId) throw rpcError(ErrorMessage.COMPARE_OTHER_UNIT, LOCATION, 'compare');
            assertUnitAccess(context, from.unitId, LOCATION, 'compare');
            const allowed = hasPermission(context, INVENTORY_SENSITIVE_PERMISSION);
            const [before, after] = await Promise.all([
                this.inventoryRepository.findVersionContent(from.id),
                this.inventoryRepository.findVersionContent(to.id),
            ]);
            const diffs = diffVersions(before, after, (item) => (allowed ? [] : SENSITIVE_FIELDS[item]));
            const contexts = await Promise.all(
                diffs.map(async ({ labelSource, ...diff }, index) => ({
                    ...diff,
                    catalogLabels: await this.catalogLookup.labels(INVENTORY_CONTEXTS[index], labelSource, context.requestId),
                })),
            );
            return { from: toVersionView(from), to: toVersionView(to), contexts };
        } catch (error) {
            throw toRpcException(error, LOCATION, 'compare');
        }
    }

    // INI-01: indicadores calculados solo sobre las unidades autorizadas
    async dashboard(unitId: string | undefined, context: RequestContext): Promise<Dashboard> {
        try {
            if (unitId) assertUnitAccess(context, unitId, LOCATION, 'dashboard');
            const unitIds = unitId ? [unitId] : unitScopeOf(context);
            if (unitIds !== null && !unitIds.length) return { inventoriesByStatus: {}, equipmentByContext: {}, averageProgress: 0, units: 0 };
            const [byStatus, byContext] = await Promise.all([
                this.inventoryRepository.summarizeWorkingVersions(unitIds),
                this.inventoryRepository.countEquipmentByContext(unitIds),
            ]);
            const inventories = byStatus.reduce((sum, row) => sum + row.count, 0);
            const average = inventories ? byStatus.reduce((sum, row) => sum + row.averageProgress * row.count, 0) / inventories : 0;
            return {
                units: unitIds ? unitIds.length : null,
                inventoriesByStatus: Object.fromEntries(byStatus.map((row) => [row.status, row.count])),
                equipmentByContext: Object.fromEntries(byContext.map((row) => [row.context, row.count])),
                averageProgress: round2(average),
            };
        } catch (error) {
            throw toRpcException(error, LOCATION, 'dashboard');
        }
    }
}
