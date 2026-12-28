import { Inject, Injectable } from '@nestjs/common';
import { INVENTORY_SENSITIVE_PERMISSION, REPORT_SENSITIVE_PERMISSION } from '../../domain/constants/access';
import { getContextDefinition, hasEquipmentCode, INVENTORY_CONTEXTS, SENSITIVE_FIELDS } from '../../domain/constants/inventory-contexts';
import type { InventoryContext } from '../../domain/constants/inventory-contexts';
import { INSTITUTIONAL_UTC_OFFSET, MAX_EXPORT_ROWS } from '../../domain/constants/limits';
import { AUDIT_LOG } from '../../domain/interfaces/audit-log.interface';
import type { AuditLog } from '../../domain/interfaces/audit-log.interface';
import type { UnitRef } from '../../domain/interfaces/catalog-item.interface';
import { ORGANIZATION_DIRECTORY } from '../../domain/interfaces/directory.interface';
import type { OrganizationDirectory } from '../../domain/interfaces/directory.interface';
import type { Attributes, EquipmentRecord, Page } from '../../domain/interfaces/inventory.interface';
import { INVENTORY_REPOSITORY } from '../../domain/interfaces/inventory.repository.interface';
import type { InventoryRepository, RecordFilter, RecordSource } from '../../domain/interfaces/inventory.repository.interface';
import { SPREADSHEET } from '../../domain/interfaces/spreadsheet.interface';
import type { Spreadsheet } from '../../domain/interfaces/spreadsheet.interface';
import { catalogIdsOf } from '../../domain/services/attributes';
import { toPage } from '../../domain/services/pages';
import { maskSensitive, stripSensitive } from '../../domain/services/sensitive-fields';
import { intersectUnits } from '../../domain/services/unit-access';
import { ErrorMessage } from 'lib/errors/error-message.enum';
import { rpcError, toRpcException } from 'lib/errors/rpc-error.helper';
import type { GenerateReportDto, SearchInventoryDto } from '../dtos/operations.dto';
import type { RequestContext } from '../interfaces/request-context.interface';
import { actorOf, hasPermission, unitScopeOf } from './access';
import { CatalogLookupService } from './catalog-lookup.service';

const LOCATION = 'QueryService';

export interface InventorySearchItem {
    id: string;
    equipmentId: string;
    code: string;
    context: InventoryContext;
    unit: UnitRef | null;
    attributes: Attributes;
}

/** CON-01 / REP-01: consulta filtrada por asignación; la exportación solo incluye los campos permitidos. */
@Injectable()
export class QueryService {
    constructor(
        @Inject(INVENTORY_REPOSITORY) private readonly inventoryRepository: InventoryRepository,
        @Inject(ORGANIZATION_DIRECTORY) private readonly organizationDirectory: OrganizationDirectory,
        @Inject(SPREADSHEET) private readonly spreadsheet: Spreadsheet,
        @Inject(AUDIT_LOG) private readonly auditLog: AuditLog,
        private readonly catalogLookup: CatalogLookupService,
    ) {}

    async search(query: SearchInventoryDto, context: RequestContext): Promise<Page<InventorySearchItem> & { catalogLabels: Record<string, string> }> {
        try {
            const pagination = { page: query.page, size: query.size };
            const filter = await this.filterOf(query, context);
            if (!filter) return { ...toPage([], 0, pagination), catalogLabels: {} };
            const [records, total] = await this.inventoryRepository.findRecordPage(filter, pagination);
            const allowed = hasPermission(context, INVENTORY_SENSITIVE_PERMISSION);
            const [units, catalogLabels] = await Promise.all([this.unitsOf(records, context.requestId), this.labelsOf(records, context.requestId)]);
            const items = records.map((record) => ({
                id: record.id,
                equipmentId: record.equipmentId,
                code: record.equipment.code,
                context: record.context,
                unit: units[record.equipment.unitId] ?? null,
                attributes: maskSensitive(record.attributes, SENSITIVE_FIELDS[record.context], allowed),
            }));
            return { ...toPage(items, total, pagination), catalogLabels };
        } catch (error) {
            throw toRpcException(error, LOCATION, 'search');
        }
    }

    // Exportación Excel (base64): sin permiso sensible se omiten los campos protegidos; se audita
    async export(query: GenerateReportDto, context: RequestContext): Promise<{ fileName: string; contentBase64: string }> {
        try {
            const actor = actorOf(context, LOCATION, 'export');
            if (query.includeSensitive && !hasPermission(context, REPORT_SENSITIVE_PERMISSION))
                throw rpcError(ErrorMessage.SENSITIVE_EXPORT_FORBIDDEN, LOCATION, 'export');
            const includeSensitive = !!query.includeSensitive;
            const filter = await this.filterOf(query, context);
            const records = filter ? await this.inventoryRepository.findRecordList(filter, MAX_EXPORT_ROWS) : [];
            const [units, labels] = await Promise.all([this.unitsOf(records, context.requestId), this.labelsOf(records, context.requestId)]);
            const label = (value: unknown): unknown =>
                Array.isArray(value) ? value.map((item: string) => labels[item] ?? item).join(', ') : (labels[value as string] ?? value);

            const contexts = query.context ? [getContextDefinition(query.context)] : INVENTORY_CONTEXTS.filter(hasEquipmentCode);
            const contentBase64 = await this.spreadsheet.write(
                contexts.map((definition) => {
                    const fields = definition.fields.filter((field) => !field.sensitive || includeSensitive);
                    return {
                        name: definition.title.slice(0, 31),
                        columns: [
                            { header: 'Unidad', key: '_unit', width: 30 },
                            { header: 'Código oficial unidad', key: '_unitCode', width: 18 },
                            ...fields.map((field) => ({ header: field.label, key: field.key, width: 20 })),
                        ],
                        rows: records
                            .filter((record) => record.context === definition.context)
                            .map((record) => {
                                const attributes = includeSensitive
                                    ? record.attributes
                                    : stripSensitive(record.attributes, SENSITIVE_FIELDS[definition.context]);
                                const unit = units[record.equipment.unitId];
                                return {
                                    _unit: unit?.name,
                                    _unitCode: unit?.officialCode,
                                    ...Object.fromEntries(fields.map((field) => [field.key, label(attributes[field.key])])),
                                };
                            }),
                    };
                }),
            );
            void this.auditLog.record(context.requestId, {
                action: includeSensitive ? 'REPORT_EXPORTED_SENSITIVE' : 'REPORT_EXPORTED',
                entity: 'report',
                actorId: actor.sub,
                actorUsername: actor.username,
                after: {
                    context: query.context,
                    unitIds: query.unitIds,
                    territoryUnitId: query.territoryUnitId,
                    version: query.version ?? 'current',
                    asOf: query.asOf,
                    rows: records.length,
                },
            });
            return { fileName: `sgit_reporte_${new Date().toISOString().slice(0, 10)}.xlsx`, contentBase64 };
        } catch (error) {
            throw toRpcException(error, LOCATION, 'export');
        }
    }

    // Filtro de la consulta limitado a las unidades autorizadas; null si no queda ninguna
    private async filterOf(query: SearchInventoryDto, context: RequestContext): Promise<RecordFilter | null> {
        let unitIds = query.unitIds?.length ? query.unitIds : null;
        if (query.territoryUnitId)
            unitIds = intersectUnits(unitIds, await this.organizationDirectory.findDescendantIds(query.territoryUnitId, context.requestId));
        unitIds = intersectUnits(unitIds, unitScopeOf(context));
        if (unitIds && !unitIds.length) return null;
        return { source: sourceOf(query), unitIds, context: query.context, statusId: query.statusId, search: query.search };
    }

    private async unitsOf(records: EquipmentRecord[], requestId: string): Promise<Record<string, UnitRef>> {
        return this.organizationDirectory.findUnitsByIds(
            records.map((record) => record.equipment.unitId),
            requestId,
        );
    }

    private async labelsOf(records: EquipmentRecord[], requestId: string): Promise<Record<string, string>> {
        const items = await this.catalogLookup.itemsByIds(
            records.flatMap((record) => catalogIdsOf(getContextDefinition(record.context), record.attributes)),
            requestId,
        );
        return Object.fromEntries(Object.values(items).map((item) => [item.id, item.name]));
    }
}

// Versión consultada; history: la aprobada vigente al cierre de la fecha de corte (hora institucional)
function sourceOf(query: SearchInventoryDto): RecordSource {
    if (query.version !== 'history') return { kind: query.version ?? 'current' };
    if (!query.asOf || Number.isNaN(Date.parse(query.asOf))) throw rpcError(ErrorMessage.HISTORY_DATE_REQUIRED, LOCATION, 'sourceOf');
    return { kind: 'history', cutoff: new Date(`${query.asOf.slice(0, 10)}T23:59:59.999${INSTITUTIONAL_UTC_OFFSET}`) };
}
