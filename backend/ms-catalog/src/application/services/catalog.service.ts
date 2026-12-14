import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';

import { AuditEmitterService } from 'lib/modules/audit';
import { AuthUser, CatalogKind, ProfileCode } from 'lib/shared';
import { RpcBadRequestException, RpcConflictException, RpcForbiddenException, RpcNotFoundException } from 'lib/shared/errors';

import { ICatalogRequestData, IItemData, IItemSearch, IResolveRequestData } from '../../domain/interfaces/catalog.interface';
import { normalizeName } from '../../domain/models/normalize';
import { CatalogItemORM, CatalogORM, CatalogRequestORM, CatalogRequestStatus } from '../../infrastructure/dbal/entities';
import { CatalogErrors } from '../../infrastructure/errors/error-message.enum';

@Injectable()
export class CatalogService {
    constructor(
        @InjectRepository(CatalogORM) private readonly catalogs: Repository<CatalogORM>,
        @InjectRepository(CatalogItemORM) private readonly items: Repository<CatalogItemORM>,
        @InjectRepository(CatalogRequestORM) private readonly requests: Repository<CatalogRequestORM>,
        private readonly audit: AuditEmitterService,
    ) {}

    listCatalogs() {
        return this.catalogs
            .find({ order: { name: 'ASC' } })
            .then((rows) => rows.map((c) => ({ id: c.id, code: c.code, name: c.name, kind: c.kind, parentCatalogCode: c.parentCatalogCode })));
    }

    async listItems(params: IItemSearch) {
        const catalog = await this.getCatalog(params.catalogCode);
        const qb = this.items.createQueryBuilder('i').where('i.catalog_id = :cid', { cid: catalog.id });
        if (!params.includeInactive) qb.andWhere('i.active = true');
        if (params.parentItemId) qb.andWhere('i.parent_item_id = :pid', { pid: params.parentItemId });
        if (params.search) qb.andWhere('i.normalized_name LIKE :s', { s: `%${normalizeName(params.search)}%` });
        const rows = await qb.orderBy('i.sort').addOrderBy('i.name').getMany();
        return rows.map((i) => this.toView(i, catalog.code));
    }

    /** Valida existencia/estado de valores referenciados y devuelve su nombre (usado por ms-inventory). */
    async validate(ids: string[]) {
        const unique = [...new Set((ids ?? []).filter(Boolean))];
        if (!unique.length) return [];
        const rows = await this.items.find({ where: { id: In(unique) }, relations: { catalog: true } });
        return rows.map((i) => this.toView(i, i.catalog.code));
    }

    /** RN-12: institucionales solo administrador; tecnológicos editables con control de duplicidad y auditoría. */
    async createItem(data: IItemData, actor: AuthUser) {
        const catalog = await this.getCatalog(data.catalogCode);
        this.assertCanEdit(catalog, actor);
        if (catalog.parentCatalogCode && !data.parentItemId) throw new RpcBadRequestException(CatalogErrors.PARENT_REQUIRED);
        if (data.parentItemId) await this.assertParent(catalog, data.parentItemId);
        await this.assertNotDuplicate(catalog.id, data.name, data.parentItemId);

        const item = await this.items.save(
            this.items.create({
                catalogId: catalog.id,
                name: data.name.trim(),
                normalizedName: normalizeName(data.name),
                parentItemId: data.parentItemId ?? null,
                active: data.active ?? true,
                createdBy: actor?.sub ?? null,
            }),
        );
        const view = this.toView(item, catalog.code);
        this.audit.record({
            source: 'ms-catalog',
            action: 'CATALOG_ITEM_CREATED',
            entity: 'catalog_item',
            entityId: item.id,
            actorId: actor?.sub,
            actorUsername: actor?.username,
            after: view,
        });
        return view;
    }

    async updateItem(id: string, data: Partial<IItemData>, actor: AuthUser) {
        const item = await this.items.findOne({ where: { id }, relations: { catalog: true } });
        if (!item) throw new RpcNotFoundException(CatalogErrors.ITEM_NOT_FOUND);
        this.assertCanEdit(item.catalog, actor);
        const before = this.toView(item, item.catalog.code);
        if (data.name && normalizeName(data.name) !== item.normalizedName) {
            await this.assertNotDuplicate(item.catalogId, data.name, item.parentItemId, id);
            item.name = data.name.trim();
            item.normalizedName = normalizeName(data.name);
        }
        if (data.active !== undefined) item.active = data.active;
        await this.items.save(item);
        const after = this.toView(item, item.catalog.code);
        this.audit.record({
            source: 'ms-catalog',
            action: 'CATALOG_ITEM_UPDATED',
            entity: 'catalog_item',
            entityId: id,
            actorId: actor?.sub,
            actorUsername: actor?.username,
            before,
            after,
        });
        return after;
    }

    async createRequest(data: ICatalogRequestData, actor: AuthUser) {
        await this.getCatalog(data.catalogCode);
        const req = await this.requests.save(
            this.requests.create({
                catalogCode: data.catalogCode,
                proposedValue: data.proposedValue.trim(),
                parentItemId: data.parentItemId ?? null,
                reason: data.reason ?? null,
                requestedBy: actor.sub,
                requestedByUsername: actor.username,
            }),
        );
        this.audit.record({
            source: 'ms-catalog',
            action: 'CATALOG_REQUEST_CREATED',
            entity: 'catalog_request',
            entityId: req.id,
            actorId: actor.sub,
            actorUsername: actor.username,
            after: req,
        });
        return req;
    }

    listRequests(status?: CatalogRequestStatus) {
        return this.requests.find({ where: status ? { status } : {}, order: { createdAt: 'DESC' }, take: 200 });
    }

    async resolveRequest({ id, approve, resolution }: IResolveRequestData, actor: AuthUser) {
        const req = await this.requests.findOneBy({ id });
        if (!req) throw new RpcNotFoundException(CatalogErrors.REQUEST_NOT_FOUND);
        if (req.status !== CatalogRequestStatus.PENDIENTE) throw new RpcConflictException(CatalogErrors.REQUEST_RESOLVED);
        let item = null;
        if (approve) item = await this.createItem({ catalogCode: req.catalogCode, name: req.proposedValue, parentItemId: req.parentItemId }, actor);
        Object.assign(req, {
            status: approve ? CatalogRequestStatus.APROBADA : CatalogRequestStatus.RECHAZADA,
            resolvedBy: actor.sub,
            resolvedAt: new Date(),
            resolution: resolution ?? null,
        });
        await this.requests.save(req);
        this.audit.record({
            source: 'ms-catalog',
            action: 'CATALOG_REQUEST_RESOLVED',
            entity: 'catalog_request',
            entityId: id,
            actorId: actor.sub,
            actorUsername: actor.username,
            after: { status: req.status },
        });
        return { request: req, item };
    }

    private async getCatalog(code: string) {
        const catalog = await this.catalogs.findOneBy({ code });
        if (!catalog) throw new RpcNotFoundException(CatalogErrors.CATALOG_NOT_FOUND);
        return catalog;
    }

    private assertCanEdit(catalog: CatalogORM, actor: AuthUser) {
        if (catalog.kind === CatalogKind.INSTITUCIONAL && actor?.profile !== ProfileCode.ADMIN)
            throw new RpcForbiddenException(CatalogErrors.INSTITUTIONAL_ONLY_ADMIN);
    }

    private async assertParent(catalog: CatalogORM, parentItemId: string) {
        const parent = await this.items.findOne({ where: { id: parentItemId }, relations: { catalog: true } });
        if (!parent || parent.catalog.code !== catalog.parentCatalogCode) throw new RpcBadRequestException(CatalogErrors.PARENT_REQUIRED);
    }

    private async assertNotDuplicate(catalogId: string, name: string, parentItemId?: string | null, exceptId?: string) {
        const qb = this.items
            .createQueryBuilder('i')
            .where('i.catalog_id = :catalogId AND i.normalized_name = :n', { catalogId, n: normalizeName(name) })
            .andWhere(parentItemId ? 'i.parent_item_id = :p' : 'i.parent_item_id IS NULL', { p: parentItemId });
        if (exceptId) qb.andWhere('i.id <> :exceptId', { exceptId });
        if (await qb.getExists()) throw new RpcConflictException(CatalogErrors.DUPLICATE);
    }

    private toView(i: CatalogItemORM, catalogCode: string) {
        return { id: i.id, catalogCode, name: i.name, parentItemId: i.parentItemId, active: i.active };
    }
}
