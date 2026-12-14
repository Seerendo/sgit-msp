import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, In, Repository } from 'typeorm';

import { AuditEmitterService } from 'lib/modules/audit';
import { ALLOWED_PARENT, AuthUser, pageParams, scopedUnitIds, toPaginated, UnitType } from 'lib/shared';
import { RpcBadRequestException, RpcConflictException, RpcNotFoundException } from 'lib/shared/errors';

import { IUnitData, IUnitSearch } from '../../domain/interfaces/organization.interface';
import { OrgUnitORM } from '../../infrastructure/dbal/entities';
import { OrganizationErrors } from '../../infrastructure/errors/error-message.enum';

@Injectable()
export class OrgUnitsService {
    constructor(
        @InjectRepository(OrgUnitORM) private readonly units: Repository<OrgUnitORM>,
        private readonly audit: AuditEmitterService,
    ) {}

    /** ORG-01: filtrar jerarquía oficial y asignaciones; Planta Central no exige provincia. */
    async search(params: IUnitSearch, user: AuthUser) {
        const { page, size, skip, take } = pageParams(params.page, params.size);
        const qb = this.units.createQueryBuilder('u').leftJoinAndSelect('u.parent', 'p').where('u.active = true');

        if (params.type) qb.andWhere('u.type = :type', { type: params.type });
        if (params.parentId) qb.andWhere('u.parent_id = :parentId', { parentId: params.parentId });
        if (params.ancestorId) qb.andWhere('u.path LIKE :path', { path: `%/${params.ancestorId}/%` });
        if (params.search) {
            qb.andWhere(new Brackets((w) => w.where('u.name ILIKE :s', { s: `%${params.search}%` }).orWhere('u.official_code ILIKE :s')));
        }
        const scope = scopedUnitIds(user);
        if (params.onlyAssigned && scope !== null) {
            if (!scope.length) return toPaginated([], 0, page, size);
            qb.andWhere('u.id IN (:...scope)', { scope });
        }

        const [rows, total] = await qb.orderBy('u.type').addOrderBy('u.name').skip(skip).take(take).getManyAndCount();
        return toPaginated(
            rows.map((u) => this.toView(u, scope)),
            total,
            page,
            size,
        );
    }

    async find(id: string, user?: AuthUser) {
        const unit = await this.units.findOne({ where: { id }, relations: { parent: true } });
        if (!unit) throw new RpcNotFoundException(OrganizationErrors.UNIT_NOT_FOUND);
        const ancestors = await this.ancestors(unit);
        return { ...this.toView(unit, scopedUnitIds(user)), ancestors };
    }

    async children(parentId: string | null) {
        const rows = await this.units.find({ where: { parentId: parentId ?? null, active: true }, order: { name: 'ASC' } });
        return rows.map((u) => this.toView(u, null));
    }

    /** Territorio (CON-01/REP-01): la unidad y todas sus descendientes, activas o no (conservan historial). */
    async descendantIds(unitId: string): Promise<string[]> {
        const rows = await this.units
            .createQueryBuilder('u')
            .select('u.id', 'id')
            .where('u.id = :unitId OR u.path LIKE :path', { unitId, path: `%/${unitId}/%` })
            .getRawMany<{ id: string }>();
        return rows.map((r) => r.id);
    }

    async byIds(ids: string[]) {
        if (!ids?.length) return [];
        const rows = await this.units.find({ where: { id: In(ids) } });
        return rows.map((u) => this.toView(u, null));
    }

    async create(data: IUnitData, actor: AuthUser) {
        const parent = await this.validateParent(data.type, data.parentId);
        await this.assertUniqueCode(data.type, data.officialCode);
        const unit = await this.units.save(
            this.units.create({
                type: data.type,
                officialCode: data.officialCode.trim(),
                name: data.name.trim(),
                typologyId: data.typologyId ?? null,
                parentId: parent?.id ?? null,
                active: data.active ?? true,
            }),
        );
        unit.path = `${parent?.path ?? '/'}${unit.id}/`;
        await this.units.save(unit);
        this.audit.record({
            source: 'ms-organization',
            action: 'UNIT_CREATED',
            entity: 'org_unit',
            entityId: unit.id,
            unitId: unit.id,
            actorId: actor?.sub,
            actorUsername: actor?.username,
            after: this.toView(unit, null),
        });
        return this.find(unit.id);
    }

    async update(id: string, data: Partial<IUnitData>, actor: AuthUser) {
        const unit = await this.units.findOneBy({ id });
        if (!unit) throw new RpcNotFoundException(OrganizationErrors.UNIT_NOT_FOUND);
        const before = this.toView(unit, null);
        if (data.officialCode && data.officialCode !== unit.officialCode) await this.assertUniqueCode(unit.type, data.officialCode, id);
        Object.assign(unit, {
            officialCode: data.officialCode?.trim() ?? unit.officialCode,
            name: data.name?.trim() ?? unit.name,
            typologyId: data.typologyId ?? unit.typologyId,
            active: data.active ?? unit.active,
        });
        await this.units.save(unit);
        this.audit.record({
            source: 'ms-organization',
            action: 'UNIT_UPDATED',
            entity: 'org_unit',
            entityId: id,
            unitId: id,
            actorId: actor?.sub,
            actorUsername: actor?.username,
            before,
            after: this.toView(unit, null),
        });
        return this.find(id);
    }

    private async validateParent(type: UnitType, parentId?: string) {
        const allowed = ALLOWED_PARENT[type];
        if (!allowed.length) {
            if (parentId) throw new RpcBadRequestException(OrganizationErrors.INVALID_PARENT);
            return null;
        }
        if (!parentId) throw new RpcBadRequestException(OrganizationErrors.INVALID_PARENT);
        const parent = await this.units.findOneBy({ id: parentId });
        if (!parent) throw new RpcNotFoundException(OrganizationErrors.PARENT_NOT_FOUND);
        if (!allowed.includes(parent.type)) throw new RpcBadRequestException(OrganizationErrors.INVALID_PARENT);
        return parent;
    }

    private async assertUniqueCode(type: UnitType, officialCode: string, exceptId?: string) {
        const existing = await this.units.findOneBy({ type, officialCode: officialCode.trim() });
        if (existing && existing.id !== exceptId) throw new RpcConflictException(OrganizationErrors.DUPLICATE_CODE);
    }

    private async ancestors(unit: OrgUnitORM) {
        const ids = unit.path.split('/').filter((x) => x && x !== unit.id);
        if (!ids.length) return [];
        const rows = await this.units.find({ where: { id: In(ids) } });
        return ids
            .map((id) => rows.find((r) => r.id === id))
            .filter(Boolean)
            .map((u) => ({ id: u.id, type: u.type, officialCode: u.officialCode, name: u.name }));
    }

    private toView(u: OrgUnitORM, scope: string[] | null) {
        return {
            id: u.id,
            type: u.type,
            officialCode: u.officialCode,
            name: u.name,
            typologyId: u.typologyId,
            parentId: u.parentId,
            parentName: u.parent?.name,
            active: u.active,
            isDemo: u.isDemo,
            assigned: scope === null ? true : scope.includes(u.id),
        };
    }
}
