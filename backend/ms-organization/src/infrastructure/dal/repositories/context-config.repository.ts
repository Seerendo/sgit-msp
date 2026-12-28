import { Injectable } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import type { InventoryContext } from '../../../domain/constants/inventory-contexts';
import type { UnitType } from '../../../domain/constants/unit-types';
import type { ContextConfig } from '../../../domain/interfaces/context-config.interface';
import type { ContextConfigRepository } from '../../../domain/interfaces/context-config.repository.interface';
import { databaseError } from '../db-errors';
import { ORMContextConfig } from '../entities/context-config.entity';
import { toContextConfig } from '../mappers/organization.mapper';

const LOCATION = 'ContextConfigRepositoryImpl';

/** Adaptador TypeORM del puerto ContextConfigRepository. */
@Injectable()
export class ContextConfigRepositoryImpl implements ContextConfigRepository {
    readonly #repository: Repository<ORMContextConfig>;

    constructor(private readonly dataSource: DataSource) {
        this.#repository = this.dataSource.getRepository(ORMContextConfig);
    }

    async findAll(): Promise<ContextConfig[]> {
        try {
            return (await this.#repository.find()).map(toContextConfig);
        } catch (error) {
            throw databaseError(error, LOCATION, 'findAll');
        }
    }

    async find(unitType: UnitType, context: InventoryContext): Promise<ContextConfig | null> {
        try {
            const entity = await this.#repository.findOneBy({ unitType, context });
            return entity ? toContextConfig(entity) : null;
        } catch (error) {
            throw databaseError(error, LOCATION, 'find');
        }
    }

    async findDisabled(unitType: UnitType): Promise<ContextConfig[]> {
        try {
            return (await this.#repository.findBy({ unitType, enabled: false })).map(toContextConfig);
        } catch (error) {
            throw databaseError(error, LOCATION, 'findDisabled');
        }
    }

    async upsert(config: ContextConfig, updatedBy: string | null): Promise<void> {
        try {
            await this.#repository.upsert({ ...config, updatedBy }, ['unitType', 'context']);
        } catch (error) {
            throw databaseError(error, LOCATION, 'upsert');
        }
    }
}
