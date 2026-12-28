import { Injectable } from '@nestjs/common';
import { Brackets, DataSource, In, IsNull, Repository } from 'typeorm';
import type { SelectQueryBuilder } from 'typeorm';
import type { UnitType } from '../../../domain/constants/unit-types';
import type { NewOrgUnit, OrgUnit, OrgUnitChanges, Pagination, UnitFilter } from '../../../domain/interfaces/org-unit.interface';
import type { OrgUnitRepository } from '../../../domain/interfaces/org-unit.repository.interface';
import { childPath } from '../../../domain/services/unit-hierarchy';
import { ErrorMessage } from 'lib/errors/error-message.enum';
import { rpcError } from 'lib/errors/rpc-error.helper';
import { databaseError, escapeLike, isUniqueViolation } from '../db-errors';
import { ORMOrgUnit } from '../entities/org-unit.entity';
import { toOrgUnit } from '../mappers/organization.mapper';

const LOCATION = 'OrgUnitRepositoryImpl';

/** Adaptador TypeORM del puerto OrgUnitRepository. */
@Injectable()
export class OrgUnitRepositoryImpl implements OrgUnitRepository {
    readonly #repository: Repository<ORMOrgUnit>;

    constructor(private readonly dataSource: DataSource) {
        this.#repository = this.dataSource.getRepository(ORMOrgUnit);
    }

    async findPage(filter: UnitFilter, pagination: Pagination): Promise<[OrgUnit[], number]> {
        try {
            const [entities, total] = await this.applyFilter(
                this.#repository.createQueryBuilder('unit').leftJoinAndSelect('unit.parent', 'parent'),
                filter,
            )
                .orderBy('unit.type')
                .addOrderBy('unit.name')
                .addOrderBy('unit.id') // desempate estable para que la paginación no repita ni salte filas
                .skip((pagination.page - 1) * pagination.size)
                .take(pagination.size)
                .getManyAndCount();
            return [entities.map(toOrgUnit), total];
        } catch (error) {
            throw databaseError(error, LOCATION, 'findPage');
        }
    }

    async findById(id: string): Promise<OrgUnit | null> {
        try {
            const entity = await this.#repository.findOne({ where: { id }, relations: { parent: true } });
            return entity ? toOrgUnit(entity) : null;
        } catch (error) {
            throw databaseError(error, LOCATION, 'findById');
        }
    }

    async findByIds(ids: string[]): Promise<OrgUnit[]> {
        try {
            return (await this.#repository.find({ where: { id: In(ids) } })).map(toOrgUnit);
        } catch (error) {
            throw databaseError(error, LOCATION, 'findByIds');
        }
    }

    async findActiveChildren(parentId: string | null): Promise<OrgUnit[]> {
        try {
            const entities = await this.#repository.find({
                where: { parentId: parentId ?? IsNull(), active: true },
                order: { name: 'ASC', id: 'ASC' },
            });
            return entities.map(toOrgUnit);
        } catch (error) {
            throw databaseError(error, LOCATION, 'findActiveChildren');
        }
    }

    async findDescendantIds(unitId: string): Promise<string[]> {
        try {
            const rows = await this.#repository
                .createQueryBuilder('unit')
                .select('unit.id', 'id')
                .where('unit.id = :unitId OR unit.path LIKE :path', { unitId, path: `%/${unitId}/%` })
                .getRawMany<{ id: string }>();
            return rows.map((row) => row.id);
        } catch (error) {
            throw databaseError(error, LOCATION, 'findDescendantIds');
        }
    }

    async findByTypeAndCode(type: UnitType, officialCode: string): Promise<OrgUnit | null> {
        try {
            const entity = await this.#repository.findOneBy({ type, officialCode });
            return entity ? toOrgUnit(entity) : null;
        } catch (error) {
            throw databaseError(error, LOCATION, 'findByTypeAndCode');
        }
    }

    async create(unit: NewOrgUnit, parentPath: string | null): Promise<OrgUnit> {
        try {
            // La ruta lleva el id propio: se crea en una transacción y se completa al conocer el id
            const saved = await this.dataSource.transaction(async (manager) => {
                const repository = manager.getRepository(ORMOrgUnit);
                const entity = await repository.save(repository.create({ ...unit, path: '/' }));
                entity.path = childPath(parentPath, entity.id);
                return repository.save(entity);
            });
            return toOrgUnit(saved);
        } catch (error) {
            // Índice único (tipo, código oficial): otra solicitud registró la misma unidad a la vez
            if (isUniqueViolation(error)) throw rpcError(ErrorMessage.UNIT_ALREADY_EXISTS, LOCATION, 'create');
            throw databaseError(error, LOCATION, 'create');
        }
    }

    async update(id: string, changes: OrgUnitChanges): Promise<OrgUnit> {
        try {
            const entity = await this.#repository.findOneByOrFail({ id });
            return toOrgUnit(await this.#repository.save(Object.assign(entity, changes)));
        } catch (error) {
            if (isUniqueViolation(error)) throw rpcError(ErrorMessage.UNIT_ALREADY_EXISTS, LOCATION, 'update');
            throw databaseError(error, LOCATION, 'update');
        }
    }

    private applyFilter(query: SelectQueryBuilder<ORMOrgUnit>, filter: UnitFilter): SelectQueryBuilder<ORMOrgUnit> {
        query.where('unit.active = true');
        if (filter.type) query.andWhere('unit.type = :type', { type: filter.type });
        if (filter.parentId) query.andWhere('unit.parentId = :parentId', { parentId: filter.parentId });
        if (filter.ancestorId) query.andWhere('unit.path LIKE :path', { path: `%/${filter.ancestorId}/%` });
        if (filter.search) {
            const search = `%${escapeLike(filter.search)}%`;
            query.andWhere(
                new Brackets((where) =>
                    where.where(`unit.name ILIKE :search ESCAPE '\\'`, { search }).orWhere(`unit.officialCode ILIKE :search ESCAPE '\\'`, { search }),
                ),
            );
        }
        if (filter.unitScope) query.andWhere('unit.id IN (:...unitScope)', { unitScope: filter.unitScope });
        return query;
    }
}
