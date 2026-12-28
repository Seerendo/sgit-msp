import { Injectable } from '@nestjs/common';
import { Brackets, DataSource, IsNull, Repository } from 'typeorm';
import type { NewUser, Pagination, User, UserChanges } from '../../../domain/interfaces/user.interface';
import type { UserRepository } from '../../../domain/interfaces/user.repository.interface';
import { ErrorMessage } from 'lib/errors/error-message.enum';
import { rpcError } from 'lib/errors/rpc-error.helper';
import { databaseError, escapeLike, isUniqueViolation } from '../db-errors';
import { ORMUser } from '../entities/user.entity';
import { ORMUserUnit } from '../entities/user-unit.entity';
import { toUser } from '../mappers/security.mapper';

const LOCATION = 'UserRepositoryImpl';
const FULL_RELATIONS = { profile: { permissions: true }, units: true } as const;

/** Adaptador TypeORM del puerto UserRepository. */
@Injectable()
export class UserRepositoryImpl implements UserRepository {
    readonly #repository: Repository<ORMUser>;

    constructor(private readonly dataSource: DataSource) {
        this.#repository = this.dataSource.getRepository(ORMUser);
    }

    async findPage(search: string | undefined, pagination: Pagination): Promise<[User[], number]> {
        try {
            const query = this.#repository.createQueryBuilder('user').leftJoinAndSelect('user.profile', 'profile');
            if (search) {
                const pattern = `%${escapeLike(search)}%`;
                query.where(
                    new Brackets((where) =>
                        where
                            .where(`user.username ILIKE :pattern ESCAPE '\\'`, { pattern })
                            .orWhere(`user.fullName ILIKE :pattern ESCAPE '\\'`, { pattern })
                            .orWhere(`user.email ILIKE :pattern ESCAPE '\\'`, { pattern }),
                    ),
                );
            }
            const [entities, total] = await query
                .orderBy('user.username', 'ASC')
                .addOrderBy('user.id', 'ASC')
                .skip((pagination.page - 1) * pagination.size)
                .take(pagination.size)
                .getManyAndCount();
            return [entities.map(toUser), total];
        } catch (error) {
            throw databaseError(error, LOCATION, 'findPage');
        }
    }

    async findById(id: string): Promise<User | null> {
        return this.findOneFull({ id }, 'findById');
    }

    async findByKeycloakId(keycloakId: string): Promise<User | null> {
        return this.findOneFull({ keycloakId }, 'findByKeycloakId');
    }

    async findByUsername(username: string): Promise<User | null> {
        return this.findOneFull({ username }, 'findByUsername');
    }

    async findUnlinked(username: string, email: string | undefined): Promise<User | null> {
        try {
            const entity = await this.#repository
                .createQueryBuilder('user')
                .where('user.keycloakId IS NULL')
                .andWhere('(LOWER(user.username) = LOWER(:username) OR LOWER(user.email) = LOWER(:email))', { username, email: email ?? '' })
                .getOne();
            return entity ? toUser(entity) : null;
        } catch (error) {
            throw databaseError(error, LOCATION, 'findUnlinked');
        }
    }

    async existsUsernameOrEmail(username: string | undefined, email: string | undefined, exceptId?: string): Promise<boolean> {
        try {
            const query = this.#repository
                .createQueryBuilder('user')
                .where('(LOWER(user.username) = LOWER(:username) OR LOWER(user.email) = LOWER(:email))', {
                    username: username?.trim() ?? '',
                    email: email?.trim() ?? '',
                });
            if (exceptId) query.andWhere('user.id <> :exceptId', { exceptId });
            return await query.getExists();
        } catch (error) {
            throw databaseError(error, LOCATION, 'existsUsernameOrEmail');
        }
    }

    async create(user: NewUser): Promise<User> {
        try {
            return toUser(await this.#repository.save(this.#repository.create(user)));
        } catch (error) {
            // Índices únicos de usuario y correo: otra solicitud registró el mismo usuario a la vez
            if (isUniqueViolation(error)) throw rpcError(ErrorMessage.USER_ALREADY_EXISTS, LOCATION, 'create');
            throw databaseError(error, LOCATION, 'create');
        }
    }

    async update(id: string, changes: UserChanges): Promise<void> {
        try {
            await this.#repository.update(id, changes);
        } catch (error) {
            if (isUniqueViolation(error)) throw rpcError(ErrorMessage.USER_ALREADY_EXISTS, LOCATION, 'update');
            throw databaseError(error, LOCATION, 'update');
        }
    }

    async linkIdentity(id: string, keycloakId: string): Promise<boolean> {
        try {
            const { affected } = await this.#repository.update({ id, keycloakId: IsNull() }, { keycloakId });
            return !!affected;
        } catch (error) {
            throw databaseError(error, LOCATION, 'linkIdentity');
        }
    }

    async touchLastLogin(id: string): Promise<void> {
        try {
            await this.#repository.update(id, { lastLoginAt: new Date() });
        } catch (error) {
            throw databaseError(error, LOCATION, 'touchLastLogin');
        }
    }

    async findUnitIds(userId: string): Promise<string[]> {
        try {
            const units = await this.dataSource.getRepository(ORMUserUnit).find({ where: { userId }, order: { createdAt: 'ASC', id: 'ASC' } });
            return units.map((unit) => unit.unitId);
        } catch (error) {
            throw databaseError(error, LOCATION, 'findUnitIds');
        }
    }

    async replaceUnits(userId: string, unitIds: string[]): Promise<void> {
        try {
            await this.dataSource.transaction(async (manager) => {
                await manager.delete(ORMUserUnit, { userId });
                if (unitIds.length)
                    await manager.insert(
                        ORMUserUnit,
                        unitIds.map((unitId) => ({ userId, unitId })),
                    );
            });
        } catch (error) {
            throw databaseError(error, LOCATION, 'replaceUnits');
        }
    }

    private async findOneFull(where: { id: string } | { keycloakId: string } | { username: string }, fn: string): Promise<User | null> {
        try {
            const entity = await this.#repository.findOne({ where, relations: FULL_RELATIONS });
            return entity ? toUser(entity) : null;
        } catch (error) {
            throw databaseError(error, LOCATION, fn);
        }
    }
}
