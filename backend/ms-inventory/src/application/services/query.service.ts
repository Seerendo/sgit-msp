import ExcelJS from 'exceljs';

import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { AuditEmitterService } from 'lib/modules/audit';
import {
    AppModule,
    AuthUser,
    getContextDefinition,
    hasPermission,
    INVENTORY_CONTEXTS,
    InventoryContext,
    InventoryVersionStatus,
    maskSensitive,
    pageParams,
    perm,
    PermissionAction,
    scopedUnitIds,
    SENSITIVE_FIELDS,
    stripSensitive,
    toPaginated,
} from 'lib/shared';
import { RpcBadRequestException, RpcForbiddenException } from 'lib/shared/errors';

import { IQuerySearch } from '../../domain/interfaces/inventory.interface';
import { EquipmentRecordORM, InventoryORM, InventoryVersionORM } from '../../infrastructure/dbal/entities';
import { InventoryErrors } from '../../infrastructure/errors/error-message.enum';
import { CatalogProxy } from '../../infrastructure/proxies/catalog.proxy';
import { OrganizationProxy } from '../../infrastructure/proxies/organization.proxy';
import { catalogIdsOf } from '../helpers/attributes';

/** CON-01 / REP-01: consulta filtrada por asignación; exportación solo de campos permitidos. */
@Injectable()
export class QueryService {
    constructor(
        @InjectRepository(EquipmentRecordORM) private readonly records: Repository<EquipmentRecordORM>,
        private readonly catalog: CatalogProxy,
        private readonly organization: OrganizationProxy,
        private readonly audit: AuditEmitterService,
    ) {}

    private async baseQuery(params: IQuerySearch, user: AuthUser) {
        const scope = scopedUnitIds(user);
        let unitIds = params.unitIds?.length ? params.unitIds : null;
        if (params.territoryUnitId) {
            const territory = await this.organization.descendantIds(params.territoryUnitId);
            unitIds = unitIds ? unitIds.filter((u) => territory.includes(u)) : territory;
        }
        if (scope !== null) unitIds = unitIds ? unitIds.filter((u) => scope.includes(u)) : scope;
        if (unitIds && !unitIds.length) return null;

        const qb = this.records.createQueryBuilder('r').innerJoinAndSelect('r.equipment', 'e');
        if (params.version === 'history') {
            // Versión aprobada vigente al cierre de la fecha de corte: la última aprobada hasta ese momento (RN-04)
            if (!params.asOf || Number.isNaN(Date.parse(params.asOf))) throw new RpcBadRequestException(InventoryErrors.HISTORY_DATE_REQUIRED);
            const cutoff = new Date(`${params.asOf.slice(0, 10)}T23:59:59.999-05:00`);
            const approved = [InventoryVersionStatus.APROBADO, InventoryVersionStatus.HISTORICO];
            qb.innerJoin(InventoryVersionORM, 'v', 'v.id = r.version_id')
                .andWhere('v.status IN (:...approved) AND v.reviewed_at <= :cutoff', { approved, cutoff })
                .andWhere(
                    `NOT EXISTS (SELECT 1 FROM inventory.inventory_version v2 WHERE v2.unit_id = v.unit_id AND v2.status IN (:...approved)
                     AND v2.reviewed_at <= :cutoff AND v2.reviewed_at > v.reviewed_at)`,
                );
            if (unitIds) qb.andWhere('v.unit_id IN (:...unitIds)', { unitIds });
        } else {
            const versionCol = params.version === 'draft' ? 'i.draft_version_id' : 'i.current_version_id';
            qb.innerJoin(InventoryORM, 'i', `${versionCol} = r.version_id`);
            if (unitIds) qb.andWhere('i.unit_id IN (:...unitIds)', { unitIds });
        }
        if (params.context) qb.andWhere('r.context = :context', { context: params.context });
        if (params.statusId) qb.andWhere("r.attributes->>'statusId' = :statusId", { statusId: params.statusId });
        if (params.search) qb.andWhere('e.code ILIKE :s', { s: `%${params.search}%` });
        return qb.orderBy('e.unitId').addOrderBy('r.context').addOrderBy('e.code');
    }

    async search(params: IQuerySearch, user: AuthUser) {
        const { page, size, skip, take } = pageParams(params.page, params.size);
        const qb = await this.baseQuery(params, user);
        if (!qb) return toPaginated([], 0, page, size);
        const [rows, total] = await qb.skip(skip).take(take).getManyAndCount();
        const canSensitive = hasPermission(user, perm(AppModule.INVENTORY, PermissionAction.SENSITIVE));
        const units = await this.organization.unitMap(rows.map((r) => r.equipment.unitId));
        const labels = await this.labels(rows);
        return {
            ...toPaginated(
                rows.map((r) => ({
                    id: r.id,
                    equipmentId: r.equipmentId,
                    code: r.equipment.code,
                    context: r.context,
                    unit: units[r.equipment.unitId] ?? null,
                    attributes: maskSensitive(r.attributes, SENSITIVE_FIELDS[r.context], canSensitive),
                })),
                total,
                page,
                size,
            ),
            catalogLabels: labels,
        };
    }

    /** Exportación Excel (base64); sin permiso sensible se omiten los campos protegidos; se audita. */
    async export(params: IQuerySearch & { includeSensitive?: boolean }, user: AuthUser) {
        const canSensitive = hasPermission(user, perm(AppModule.REPORT, PermissionAction.SENSITIVE));
        if (params.includeSensitive && !canSensitive) throw new RpcForbiddenException('No tiene permiso para exportar datos sensibles');
        const qb = await this.baseQuery(params, user);
        const rows = qb ? await qb.take(20000).getMany() : [];
        const units = await this.organization.unitMap(rows.map((r) => r.equipment.unitId));
        const labels = await this.labels(rows);
        const label = (v: any) => (Array.isArray(v) ? v.map((x) => labels[x] ?? x).join(', ') : (labels[v] ?? v));

        const wb = new ExcelJS.Workbook();
        wb.creator = 'SGIT-MSP';
        const contexts = params.context
            ? [params.context]
            : INVENTORY_CONTEXTS.filter((c) => c.fields.some((f) => f.key === 'code')).map((c) => c.context);
        for (const context of contexts) {
            const def = getContextDefinition(context as InventoryContext);
            const fields = def.fields.filter((f) => !f.sensitive || params.includeSensitive);
            const ws = wb.addWorksheet(def.title.slice(0, 31));
            ws.columns = [
                { header: 'Unidad', key: '_unit', width: 30 },
                { header: 'Código oficial unidad', key: '_unitCode', width: 18 },
                ...fields.map((f) => ({ header: f.label, key: f.key, width: 20 })),
            ];
            ws.getRow(1).font = { bold: true };
            for (const r of rows.filter((x) => x.context === context)) {
                const attrs = params.includeSensitive ? r.attributes : stripSensitive(r.attributes, SENSITIVE_FIELDS[context]);
                const unit = units[r.equipment.unitId];
                ws.addRow({
                    _unit: unit?.name,
                    _unitCode: unit?.officialCode,
                    ...Object.fromEntries(fields.map((f) => [f.key, label(attrs[f.key])])),
                });
            }
        }
        const buffer = await wb.xlsx.writeBuffer();
        this.audit.record({
            source: 'ms-inventory',
            action: params.includeSensitive ? 'REPORT_EXPORTED_SENSITIVE' : 'REPORT_EXPORTED',
            entity: 'report',
            actorId: user.sub,
            actorUsername: user.username,
            after: {
                context: params.context,
                unitIds: params.unitIds,
                territoryUnitId: params.territoryUnitId,
                version: params.version ?? 'current',
                asOf: params.asOf,
                rows: rows.length,
            },
        });
        return {
            fileName: `sgit_reporte_${new Date().toISOString().slice(0, 10)}.xlsx`,
            contentBase64: Buffer.from(buffer as ArrayBuffer).toString('base64'),
        };
    }

    private async labels(rows: EquipmentRecordORM[]) {
        const ids = rows.flatMap((r) => catalogIdsOf(getContextDefinition(r.context), r.attributes));
        const items = await this.catalog.itemsByIds(ids);
        return Object.fromEntries(Object.values(items).map((i) => [i.id, i.name]));
    }
}
