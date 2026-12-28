import { Injectable } from '@nestjs/common';
import { DataSource, In, Repository } from 'typeorm';
import type { Catalog, CatalogItem, ItemFilter, NewCatalogItem } from '../../../domain/interfaces/catalog.interface';
import type { CatalogRepository } from '../../../domain/interfaces/catalog.repository.interface';
import { ErrorMessage } from 'lib/errors/error-message.enum';
import { rpcError } from 'lib/errors/rpc-error.helper';
import { databaseError, escapeLike, isUniqueViolation } from '../db-errors';
import { ORMCatalog } from '../entities/catalog.entity';
import { ORMCatalogItem } from '../entities/catalog-item.entity';
import { toCatalog, toCatalogItem } from '../mappers/catalog.mapper';

const LOCATION = 'CatalogRepositoryImpl';

/** Adaptador TypeORM del puerto CatalogRepository. */
@Injectable()
export class CatalogRepositoryImpl implements CatalogRepository {
    readonly #catalogs: Repository<ORMCatalog>;
    readonly #items: Repository<ORMCatalogItem>;

    constructor(private readonly dataSource: DataSource) {
        this.#catalogs = this.dataSource.getRepository(ORMCatalog);
        this.#items = this.dataSource.getRepository(ORMCatalogItem);
    }

    async findCatalogs(): Promise<Catalog[]> {
        try {
            return (await this.#catalogs.find({ order: { name: 'ASC' } })).map(toCatalog);
        } catch (error) {
            throw databaseError(error, LOCATION, 'findCatalogs');
        }
    }

    async findCatalogByCode(code: string): Promise<Catalog | null> {
        try {
            const entity = await this.#catalogs.findOneBy({ code });
            return entity ? toCatalog(entity) : null;
        } catch (error) {
            throw databaseError(error, LOCATION, 'findCatalogByCode');
        }
    }

    async saveCatalog(catalog: Omit<Catalog, 'id'>): Promise<Catalog> {
        try {
            return toCatalog(await this.#catalogs.save(this.#catalogs.create(catalog)));
        } catch (error) {
            throw databaseError(error, LOCATION, 'saveCatalog');
        }
    }

    async findItems(filter: ItemFilter): Promise<CatalogItem[]> {
        try {
            const query = this.#items.createQueryBuilder('item').innerJoinAndSelect('item.catalog', 'catalog').where('item.catalogId = :catalogId', {
                catalogId: filter.catalogId,
            });
            if (!filter.includeInactive) query.andWhere('item.active = true');
            if (filter.parentItemId) query.andWhere('item.parentItemId = :parentItemId', { parentItemId: filter.parentItemId });
            if (filter.normalizedSearch)
                query.andWhere(`item.normalizedName LIKE :search ESCAPE '\\'`, { search: `%${escapeLike(filter.normalizedSearch)}%` });
            const entities = await query.orderBy('item.sort').addOrderBy('item.name').addOrderBy('item.id').getMany();
            return entities.map(toCatalogItem);
        } catch (error) {
            throw databaseError(error, LOCATION, 'findItems');
        }
    }

    async findItemById(id: string): Promise<CatalogItem | null> {
        try {
            const entity = await this.#items.findOne({ where: { id }, relations: { catalog: true } });
            return entity ? toCatalogItem(entity) : null;
        } catch (error) {
            throw databaseError(error, LOCATION, 'findItemById');
        }
    }

    async findItemsByIds(ids: string[]): Promise<CatalogItem[]> {
        try {
            return (await this.#items.find({ where: { id: In(ids) }, relations: { catalog: true } })).map(toCatalogItem);
        } catch (error) {
            throw databaseError(error, LOCATION, 'findItemsByIds');
        }
    }

    async existsItem(catalogId: string, normalizedName: string, parentItemId: string | null, exceptId?: string): Promise<boolean> {
        try {
            const query = this.#items
                .createQueryBuilder('item')
                .where('item.catalogId = :catalogId AND item.normalizedName = :normalizedName', { catalogId, normalizedName })
                .andWhere(parentItemId ? 'item.parentItemId = :parentItemId' : 'item.parentItemId IS NULL', { parentItemId });
            if (exceptId) query.andWhere('item.id <> :exceptId', { exceptId });
            return await query.getExists();
        } catch (error) {
            throw databaseError(error, LOCATION, 'existsItem');
        }
    }

    async saveItem(item: NewCatalogItem): Promise<CatalogItem> {
        try {
            const saved = await this.#items.save(this.#items.create(item));
            return (await this.findItemById(saved.id)) as CatalogItem;
        } catch (error) {
            // Índice único (catálogo, nombre normalizado, padre): otra solicitud registró el mismo valor a la vez
            if (isUniqueViolation(error)) throw rpcError(ErrorMessage.CATALOG_ITEM_ALREADY_EXISTS, LOCATION, 'saveItem');
            throw databaseError(error, LOCATION, 'saveItem');
        }
    }

    async updateItem(id: string, changes: Partial<Pick<CatalogItem, 'name' | 'normalizedName' | 'active'>>): Promise<CatalogItem> {
        try {
            const entity = await this.#items.findOneByOrFail({ id });
            await this.#items.save(Object.assign(entity, changes));
            return (await this.findItemById(id)) as CatalogItem;
        } catch (error) {
            if (isUniqueViolation(error)) throw rpcError(ErrorMessage.CATALOG_ITEM_ALREADY_EXISTS, LOCATION, 'updateItem');
            throw databaseError(error, LOCATION, 'updateItem');
        }
    }
}
