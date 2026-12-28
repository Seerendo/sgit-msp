import { Injectable } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import type { CatalogRequestStatus } from '../../../domain/constants/catalog-kinds';
import type { CatalogRequest, CatalogRequestResolution, NewCatalogRequest } from '../../../domain/interfaces/catalog.interface';
import type { CatalogRequestRepository } from '../../../domain/interfaces/catalog-request.repository.interface';
import { databaseError } from '../db-errors';
import { ORMCatalogRequest } from '../entities/catalog-request.entity';
import { toCatalogRequest } from '../mappers/catalog.mapper';

const LOCATION = 'CatalogRequestRepositoryImpl';

/** Adaptador TypeORM del puerto CatalogRequestRepository. */
@Injectable()
export class CatalogRequestRepositoryImpl implements CatalogRequestRepository {
    readonly #repository: Repository<ORMCatalogRequest>;

    constructor(private readonly dataSource: DataSource) {
        this.#repository = this.dataSource.getRepository(ORMCatalogRequest);
    }

    async findById(id: string): Promise<CatalogRequest | null> {
        try {
            const entity = await this.#repository.findOneBy({ id });
            return entity ? toCatalogRequest(entity) : null;
        } catch (error) {
            throw databaseError(error, LOCATION, 'findById');
        }
    }

    async findLatest(status: CatalogRequestStatus | undefined, limit: number): Promise<CatalogRequest[]> {
        try {
            const entities = await this.#repository.find({ where: status ? { status } : {}, order: { createdAt: 'DESC', id: 'ASC' }, take: limit });
            return entities.map(toCatalogRequest);
        } catch (error) {
            throw databaseError(error, LOCATION, 'findLatest');
        }
    }

    async save(request: NewCatalogRequest): Promise<CatalogRequest> {
        try {
            return toCatalogRequest(await this.#repository.save(this.#repository.create(request)));
        } catch (error) {
            throw databaseError(error, LOCATION, 'save');
        }
    }

    async resolve(id: string, resolution: CatalogRequestResolution): Promise<CatalogRequest> {
        try {
            const entity = await this.#repository.findOneByOrFail({ id });
            return toCatalogRequest(await this.#repository.save(Object.assign(entity, resolution, { resolvedAt: new Date() })));
        } catch (error) {
            throw databaseError(error, LOCATION, 'resolve');
        }
    }
}
