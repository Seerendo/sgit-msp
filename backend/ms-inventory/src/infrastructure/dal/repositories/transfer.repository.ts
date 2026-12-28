import { Injectable } from '@nestjs/common';
import { Brackets, DataSource, Repository } from 'typeorm';
import { TransferStatus } from '../../../domain/constants/inventory-status';
import type { Pagination } from '../../../domain/interfaces/inventory.interface';
import type { NewTransfer, Transfer, TransferFilter, TransferRepository } from '../../../domain/interfaces/transfer.interface';
import { databaseError } from '../db-errors';
import { ORMTransfer } from '../entities/transfer.entity';
import { toTransfer } from '../mappers/inventory.mapper';

const LOCATION = 'TransferRepositoryImpl';

/** Adaptador TypeORM del puerto TransferRepository. */
@Injectable()
export class TransferRepositoryImpl implements TransferRepository {
    readonly #repository: Repository<ORMTransfer>;

    constructor(private readonly dataSource: DataSource) {
        this.#repository = this.dataSource.getRepository(ORMTransfer);
    }

    async findById(id: string): Promise<Transfer | null> {
        try {
            const entity = await this.#repository.findOneBy({ id });
            return entity ? toTransfer(entity) : null;
        } catch (error) {
            throw databaseError(error, LOCATION, 'findById');
        }
    }

    async existsPending(equipmentId: string): Promise<boolean> {
        try {
            return await this.#repository.existsBy({ equipmentId, status: TransferStatus.SOLICITADO });
        } catch (error) {
            throw databaseError(error, LOCATION, 'existsPending');
        }
    }

    async create(transfer: NewTransfer): Promise<Transfer> {
        try {
            return toTransfer(await this.#repository.save(this.#repository.create({ ...transfer, status: TransferStatus.SOLICITADO })));
        } catch (error) {
            throw databaseError(error, LOCATION, 'create');
        }
    }

    async cancel(id: string): Promise<Transfer> {
        try {
            const entity = await this.#repository.findOneByOrFail({ id });
            entity.status = TransferStatus.CANCELADO;
            return toTransfer(await this.#repository.save(entity));
        } catch (error) {
            throw databaseError(error, LOCATION, 'cancel');
        }
    }

    async findPage(filter: TransferFilter, pagination: Pagination): Promise<[Transfer[], number]> {
        try {
            const query = this.#repository.createQueryBuilder('transfer');
            if (filter.unitScope) {
                const scope = filter.unitScope;
                const columns =
                    filter.direction === 'in'
                        ? ['transfer.destinationUnitId']
                        : filter.direction === 'out'
                          ? ['transfer.originUnitId']
                          : ['transfer.originUnitId', 'transfer.destinationUnitId'];
                query.andWhere(new Brackets((where) => columns.forEach((column) => where.orWhere(`${column} IN (:...scope)`, { scope }))));
            }
            if (filter.status) query.andWhere('transfer.status = :status', { status: filter.status });
            if (filter.equipmentId) query.andWhere('transfer.equipmentId = :equipmentId', { equipmentId: filter.equipmentId });
            const [entities, total] = await query
                .orderBy('transfer.createdAt', 'DESC')
                .addOrderBy('transfer.id', 'ASC')
                .skip((pagination.page - 1) * pagination.size)
                .take(pagination.size)
                .getManyAndCount();
            return [entities.map(toTransfer), total];
        } catch (error) {
            throw databaseError(error, LOCATION, 'findPage');
        }
    }
}
