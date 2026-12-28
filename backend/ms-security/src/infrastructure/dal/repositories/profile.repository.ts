import { Injectable } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import type { Profile } from '../../../domain/interfaces/profile.interface';
import type { ProfileRepository } from '../../../domain/interfaces/profile.repository.interface';
import { databaseError } from '../db-errors';
import { ORMProfile } from '../entities/profile.entity';
import { ORMProfilePermission } from '../entities/profile-permission.entity';
import { toProfile } from '../mappers/security.mapper';

const LOCATION = 'ProfileRepositoryImpl';

/** Adaptador TypeORM del puerto ProfileRepository. */
@Injectable()
export class ProfileRepositoryImpl implements ProfileRepository {
    readonly #repository: Repository<ORMProfile>;

    constructor(private readonly dataSource: DataSource) {
        this.#repository = this.dataSource.getRepository(ORMProfile);
    }

    async findAll(): Promise<Profile[]> {
        try {
            return (await this.#repository.find({ relations: { permissions: true }, order: { name: 'ASC', id: 'ASC' } })).map(toProfile);
        } catch (error) {
            throw databaseError(error, LOCATION, 'findAll');
        }
    }

    async findById(id: string): Promise<Profile | null> {
        try {
            const entity = await this.#repository.findOne({ where: { id }, relations: { permissions: true } });
            return entity ? toProfile(entity) : null;
        } catch (error) {
            throw databaseError(error, LOCATION, 'findById');
        }
    }

    async findByCode(code: string): Promise<Profile | null> {
        try {
            const entity = await this.#repository.findOne({ where: { code }, relations: { permissions: true } });
            return entity ? toProfile(entity) : null;
        } catch (error) {
            throw databaseError(error, LOCATION, 'findByCode');
        }
    }

    async create(code: string, name: string, permissions: string[]): Promise<Profile> {
        try {
            const entity = this.#repository.create({ code, name, active: true, permissions: permissions.map((permission) => ({ permission })) });
            return toProfile(await this.#repository.save(entity));
        } catch (error) {
            throw databaseError(error, LOCATION, 'create');
        }
    }

    async replacePermissions(profileId: string, permissions: string[]): Promise<void> {
        try {
            await this.dataSource.transaction(async (manager) => {
                await manager.delete(ORMProfilePermission, { profileId });
                if (permissions.length)
                    await manager.insert(
                        ORMProfilePermission,
                        permissions.map((permission) => ({ profileId, permission })),
                    );
            });
        } catch (error) {
            throw databaseError(error, LOCATION, 'replacePermissions');
        }
    }
}
