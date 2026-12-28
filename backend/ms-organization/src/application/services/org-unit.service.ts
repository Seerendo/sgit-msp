import { Inject, Injectable } from '@nestjs/common';
import { AUDIT_LOG } from '../../domain/interfaces/audit-log.interface';
import type { AuditLog } from '../../domain/interfaces/audit-log.interface';
import type { OrgUnit, OrgUnitChanges, Page, Pagination } from '../../domain/interfaces/org-unit.interface';
import { ORG_UNIT_REPOSITORY } from '../../domain/interfaces/org-unit.repository.interface';
import type { OrgUnitRepository } from '../../domain/interfaces/org-unit.repository.interface';
import { toPage } from '../../domain/services/pages';
import { ancestorIds, isAllowedParent, requiresParent } from '../../domain/services/unit-hierarchy';
import { scopedUnitIds } from '../../domain/services/unit-scopes';
import { ErrorMessage } from 'lib/errors/error-message.enum';
import { rpcError, toRpcException } from 'lib/errors/rpc-error.helper';
import type { CreateUnitDto, SearchUnitsDto, UpdateUnitDto } from '../dtos/org-unit.dto';
import type { OrgUnitDetailView, OrgUnitView } from '../interfaces/org-unit-view.interface';
import type { RequestContext } from '../interfaces/request-context.interface';
import { toOrgUnitView, toUnitAncestorView } from '../mappers/org-unit-view.mapper';

const LOCATION = 'OrgUnitService';

/** Casos de uso de la jerarquía organizacional (ORG-01, ADM-03). */
@Injectable()
export class OrgUnitService {
    constructor(
        @Inject(ORG_UNIT_REPOSITORY) private readonly unitRepository: OrgUnitRepository,
        @Inject(AUDIT_LOG) private readonly auditLog: AuditLog,
    ) {}

    // ORG-01: filtrar la jerarquía y las asignaciones del usuario; Planta Central no exige provincia
    async search(query: SearchUnitsDto, context: RequestContext): Promise<Page<OrgUnitView>> {
        try {
            const pagination: Pagination = { page: query.page, size: query.size };
            const scope = scopedUnitIds(context.user?.profile, context.user?.unitIds);
            const unitScope = query.onlyAssigned ? scope : null;
            if (unitScope?.length === 0) return toPage([], 0, pagination);
            const [units, total] = await this.unitRepository.findPage(
                { type: query.type, parentId: query.parentId, ancestorId: query.ancestorId, search: query.search, unitScope },
                pagination,
            );
            return toPage(
                units.map((unit) => toOrgUnitView(unit, scope)),
                total,
                pagination,
            );
        } catch (error) {
            throw toRpcException(error, LOCATION, 'search');
        }
    }

    async find(id: string, context: RequestContext): Promise<OrgUnitDetailView> {
        try {
            return await this.detail(id, scopedUnitIds(context.user?.profile, context.user?.unitIds));
        } catch (error) {
            throw toRpcException(error, LOCATION, 'find');
        }
    }

    async children(parentId: string | null): Promise<OrgUnitView[]> {
        try {
            return (await this.unitRepository.findActiveChildren(parentId)).map((unit) => toOrgUnitView(unit, null));
        } catch (error) {
            throw toRpcException(error, LOCATION, 'children');
        }
    }

    // Territorio (CON-01/REP-01): la unidad y todas sus descendientes
    async descendantIds(unitId: string): Promise<string[]> {
        try {
            return await this.unitRepository.findDescendantIds(unitId);
        } catch (error) {
            throw toRpcException(error, LOCATION, 'descendantIds');
        }
    }

    async byIds(ids: string[]): Promise<OrgUnitView[]> {
        try {
            if (!ids.length) return [];
            return (await this.unitRepository.findByIds(ids)).map((unit) => toOrgUnitView(unit, null));
        } catch (error) {
            throw toRpcException(error, LOCATION, 'byIds');
        }
    }

    async create(data: CreateUnitDto, context: RequestContext): Promise<OrgUnitDetailView> {
        try {
            const parent = await this.validParent(data);
            await this.assertUniqueCode(data.type, data.officialCode, undefined, 'create');
            const unit = await this.unitRepository.create(
                {
                    type: data.type,
                    officialCode: data.officialCode.trim(),
                    name: data.name.trim(),
                    typologyId: data.typologyId ?? null,
                    parentId: parent?.id ?? null,
                    active: data.active ?? true,
                    isDemo: false,
                },
                parent?.path ?? null,
            );
            void this.audit(context, 'UNIT_CREATED', unit.id, null, toOrgUnitView(unit, null));
            return await this.detail(unit.id, null);
        } catch (error) {
            throw toRpcException(error, LOCATION, 'create');
        }
    }

    async update(data: UpdateUnitDto, context: RequestContext): Promise<OrgUnitDetailView> {
        try {
            const unit = await this.unitRepository.findById(data.id);
            if (!unit) throw rpcError(ErrorMessage.UNIT_NOT_FOUND, LOCATION, 'update');
            if (data.officialCode && data.officialCode !== unit.officialCode)
                await this.assertUniqueCode(unit.type, data.officialCode, unit.id, 'update');
            const changes: OrgUnitChanges = {
                officialCode: data.officialCode?.trim() ?? unit.officialCode,
                name: data.name?.trim() ?? unit.name,
                typologyId: data.typologyId ?? unit.typologyId,
                active: data.active ?? unit.active,
            };
            const updated = await this.unitRepository.update(unit.id, changes);
            void this.audit(context, 'UNIT_UPDATED', unit.id, toOrgUnitView(unit, null), toOrgUnitView(updated, null));
            return await this.detail(unit.id, null);
        } catch (error) {
            throw toRpcException(error, LOCATION, 'update');
        }
    }

    private async detail(id: string, unitScope: string[] | null): Promise<OrgUnitDetailView> {
        const unit = await this.unitRepository.findById(id);
        if (!unit) throw rpcError(ErrorMessage.UNIT_NOT_FOUND, LOCATION, 'detail');
        const ids = ancestorIds(unit);
        const found = ids.length ? await this.unitRepository.findByIds(ids) : [];
        // Se conserva el orden de la ruta (de la raíz al padre)
        const ancestors = ids.flatMap((ancestorId) => found.filter((ancestor) => ancestor.id === ancestorId)).map(toUnitAncestorView);
        return { ...toOrgUnitView(unit, unitScope), ancestors };
    }

    private async validParent(data: CreateUnitDto): Promise<OrgUnit | null> {
        if (!requiresParent(data.type) && !data.parentId) return null;
        if (!data.parentId) throw rpcError(ErrorMessage.INVALID_PARENT_UNIT, LOCATION, 'validParent');
        const parent = await this.unitRepository.findById(data.parentId);
        if (!parent) throw rpcError(ErrorMessage.PARENT_UNIT_NOT_FOUND, LOCATION, 'validParent');
        if (!isAllowedParent(data.type, parent)) throw rpcError(ErrorMessage.INVALID_PARENT_UNIT, LOCATION, 'validParent');
        return parent;
    }

    private async assertUniqueCode(type: OrgUnit['type'], officialCode: string, exceptId: string | undefined, fn: string): Promise<void> {
        const existing = await this.unitRepository.findByTypeAndCode(type, officialCode.trim());
        if (existing && existing.id !== exceptId) throw rpcError(ErrorMessage.UNIT_ALREADY_EXISTS, LOCATION, fn);
    }

    private audit(context: RequestContext, action: string, unitId: string, before: OrgUnitView | null, after: OrgUnitView): Promise<void> {
        return this.auditLog.record(context.requestId, {
            action,
            entity: 'org_unit',
            entityId: unitId,
            unitId,
            actorId: context.user?.sub,
            actorUsername: context.user?.username,
            before,
            after,
        });
    }
}
