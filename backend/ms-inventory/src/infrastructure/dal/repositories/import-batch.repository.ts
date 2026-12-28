import { Injectable } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import type { ImportBatch, ImportBatchRepository, NewImportBatch } from '../../../domain/interfaces/import-batch.interface';
import { databaseError } from '../db-errors';
import { ORMImportBatch } from '../entities/import-batch.entity';
import { toImportBatch } from '../mappers/inventory.mapper';

const LOCATION = 'ImportBatchRepositoryImpl';

/** Adaptador TypeORM del puerto ImportBatchRepository. */
@Injectable()
export class ImportBatchRepositoryImpl implements ImportBatchRepository {
    readonly #repository: Repository<ORMImportBatch>;

    constructor(private readonly dataSource: DataSource) {
        this.#repository = this.dataSource.getRepository(ORMImportBatch);
    }

    async create(batch: NewImportBatch): Promise<ImportBatch> {
        try {
            return toImportBatch(await this.#repository.save(this.#repository.create(batch)));
        } catch (error) {
            throw databaseError(error, LOCATION, 'create');
        }
    }

    async findById(id: string): Promise<ImportBatch | null> {
        try {
            const entity = await this.#repository.findOneBy({ id });
            return entity ? toImportBatch(entity) : null;
        } catch (error) {
            throw databaseError(error, LOCATION, 'findById');
        }
    }
}
