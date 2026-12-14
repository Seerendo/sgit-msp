import { Injectable } from '@nestjs/common';
import { DataSource, ILike, Repository } from 'typeorm';

import { UserORM } from '../entities';

const FULL_RELATIONS = { profile: { permissions: true }, units: true } as const;

@Injectable()
export class UserORMRepository {
    readonly #repo: Repository<UserORM>;

    constructor(private readonly dataSource: DataSource) {
        this.#repo = this.dataSource.getRepository(UserORM);
    }

    get repo() {
        return this.#repo;
    }

    findFull(id: string): Promise<UserORM | null> {
        return this.#repo.findOne({ where: { id }, relations: FULL_RELATIONS });
    }

    findByKeycloakId(keycloakId: string): Promise<UserORM | null> {
        return this.#repo.findOne({ where: { keycloakId }, relations: FULL_RELATIONS });
    }

    /** Usuario aún no vinculado a Keycloak con el mismo usuario o correo (primer ingreso). */
    findUnlinked(username: string, email?: string): Promise<UserORM | null> {
        return this.#repo
            .createQueryBuilder('u')
            .where('u.keycloak_id IS NULL')
            .andWhere('(LOWER(u.username) = LOWER(:username) OR LOWER(u.email) = LOWER(:email))', { username: username ?? '', email: email ?? '' })
            .getOne();
    }

    paginate(search: string | undefined, skip: number, take: number) {
        const where = search ? [{ username: ILike(`%${search}%`) }, { fullName: ILike(`%${search}%`) }, { email: ILike(`%${search}%`) }] : {};
        return this.#repo.findAndCount({ where, relations: { profile: true }, order: { username: 'ASC' }, skip, take });
    }
}
