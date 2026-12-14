import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { DEFAULT_PROFILE_PERMISSIONS, ProfileCode } from 'lib/shared';

import { ProfileORM, UserORM } from '../../infrastructure/dbal/entities';
import { KeycloakAdminService } from '../../infrastructure/keycloak/keycloak-admin.service';

const PROFILE_NAMES: Record<ProfileCode, string> = {
    [ProfileCode.ADMIN]: 'Administrador',
    [ProfileCode.SUPERVISOR]: 'Supervisor',
    [ProfileCode.REGISTRADOR]: 'Registrador',
    [ProfileCode.CONSULTA]: 'Consulta',
};

const KC_RETRY_MS = 5000;
const KC_MAX_ATTEMPTS = 24;

/** Perfiles base con la matriz propuesta y administrador inicial en SGIT y Keycloak (idempotente). */
@Injectable()
export class SeedService implements OnApplicationBootstrap {
    private readonly logger = new Logger(SeedService.name);

    constructor(
        @InjectRepository(ProfileORM) private readonly profiles: Repository<ProfileORM>,
        @InjectRepository(UserORM) private readonly users: Repository<UserORM>,
        private readonly keycloak: KeycloakAdminService,
        private readonly config: ConfigService,
    ) {}

    async onApplicationBootstrap() {
        for (const code of Object.values(ProfileCode)) {
            if (await this.profiles.existsBy({ code })) continue;
            await this.profiles.save(
                this.profiles.create({
                    code,
                    name: PROFILE_NAMES[code],
                    permissions: DEFAULT_PROFILE_PERMISSIONS[code].map((permission) => ({ permission })),
                }),
            );
            this.logger.log(`Perfil ${code} creado`);
        }

        const username = this.config.get<string>('SEED_ADMIN_USERNAME');
        if (!username) return;
        let admin = await this.users.findOneBy({ username });
        if (!admin) {
            const profile = await this.profiles.findOneBy({ code: ProfileCode.ADMIN });
            admin = await this.users.save(
                this.users.create({
                    username,
                    email: this.config.get<string>('SEED_ADMIN_EMAIL'),
                    fullName: 'Administrador SGIT',
                    profileId: profile.id,
                }),
            );
            this.logger.warn(`Usuario administrador inicial "${username}" creado en SGIT.`);
        }
        // Keycloak puede tardar más en arrancar: se aprovisiona en segundo plano sin bloquear el microservicio.
        if (!admin.keycloakId) void this.provisionAdmin(admin, 1);
    }

    private async provisionAdmin(admin: UserORM, attempt: number): Promise<void> {
        try {
            const existing = await this.keycloak.findByUsername(admin.username);
            let keycloakId = existing?.id;
            if (!keycloakId) {
                const password = this.config.get<string>('SEED_ADMIN_PASSWORD');
                if (!password) return this.logger.warn('SEED_ADMIN_PASSWORD no definido: el administrador inicial no se creó en Keycloak.');
                keycloakId = await this.keycloak.createUser(
                    { username: admin.username, email: admin.email, fullName: admin.fullName, enabled: true },
                    password,
                );
                this.logger.warn(`Administrador "${admin.username}" creado en Keycloak con contraseña temporal (SEED_ADMIN_PASSWORD).`);
            }
            await this.users.update(admin.id, { keycloakId });
        } catch (error) {
            if (attempt >= KC_MAX_ATTEMPTS)
                return this.logger.error(`No se pudo aprovisionar el administrador en Keycloak: ${(error as Error).message}`);
            setTimeout(() => void this.provisionAdmin(admin, attempt + 1), KC_RETRY_MS);
        }
    }
}
