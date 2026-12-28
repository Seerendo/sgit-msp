import { Inject, Injectable, Logger } from '@nestjs/common';
import type { OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DEFAULT_PROFILE_PERMISSIONS } from '../../domain/constants/permissions';
import { PROFILE_NAMES, ProfileCode } from '../../domain/constants/profiles';
import { IDENTITY_PROVIDER } from '../../domain/interfaces/identity-provider.interface';
import type { IdentityProvider } from '../../domain/interfaces/identity-provider.interface';
import { PROFILE_REPOSITORY } from '../../domain/interfaces/profile.repository.interface';
import type { ProfileRepository } from '../../domain/interfaces/profile.repository.interface';
import type { User } from '../../domain/interfaces/user.interface';
import { USER_REPOSITORY } from '../../domain/interfaces/user.repository.interface';
import type { UserRepository } from '../../domain/interfaces/user.repository.interface';

const KEYCLOAK_RETRY_MS = 5000;
const KEYCLOAK_MAX_ATTEMPTS = 24;

/** Siembra al arrancar los perfiles base con la matriz propuesta y el administrador inicial en SGIT y Keycloak. Idempotente. */
@Injectable()
export class SecuritySeedService implements OnApplicationBootstrap {
    readonly #logger = new Logger(SecuritySeedService.name);

    constructor(
        @Inject(PROFILE_REPOSITORY) private readonly profileRepository: ProfileRepository,
        @Inject(USER_REPOSITORY) private readonly userRepository: UserRepository,
        @Inject(IDENTITY_PROVIDER) private readonly identityProvider: IdentityProvider,
        private readonly config: ConfigService,
    ) {}

    async onApplicationBootstrap(): Promise<void> {
        for (const code of Object.values(ProfileCode)) {
            if (await this.profileRepository.findByCode(code)) continue;
            await this.profileRepository.create(code, PROFILE_NAMES[code], DEFAULT_PROFILE_PERMISSIONS[code]);
            this.#logger.log(`Perfil ${code} creado`);
        }

        const username = this.config.get<string>('SEED_ADMIN_USERNAME');
        if (!username) return;
        let admin = await this.userRepository.findByUsername(username);
        if (!admin) {
            const profile = await this.profileRepository.findByCode(ProfileCode.ADMIN);
            if (!profile) return;
            admin = await this.userRepository.create({
                username,
                email: this.config.get<string>('SEED_ADMIN_EMAIL') ?? '',
                fullName: 'Administrador SGIT',
                profileId: profile.id,
                active: true,
                keycloakId: null,
            });
            this.#logger.warn('Usuario administrador inicial creado en SGIT');
        }
        // Keycloak puede tardar más en arrancar: se aprovisiona en segundo plano sin bloquear el microservicio
        if (!admin.keycloakId) void this.provisionAdmin(admin, 1);
    }

    private async provisionAdmin(admin: User, attempt: number): Promise<void> {
        try {
            let keycloakId = await this.identityProvider.findIdByUsername(admin.username);
            if (!keycloakId) {
                const password = this.config.get<string>('SEED_ADMIN_PASSWORD');
                if (!password) return this.#logger.warn('SEED_ADMIN_PASSWORD no definido: el administrador inicial no se creó en Keycloak');
                keycloakId = await this.identityProvider.createAccount(
                    { username: admin.username, email: admin.email, fullName: admin.fullName, enabled: true },
                    password,
                );
                this.#logger.warn('Administrador inicial creado en Keycloak con contraseña temporal (SEED_ADMIN_PASSWORD)');
            }
            await this.userRepository.update(admin.id, { keycloakId });
        } catch (error) {
            if (attempt >= KEYCLOAK_MAX_ATTEMPTS)
                return this.#logger.error(`No se pudo aprovisionar el administrador en Keycloak: ${(error as Error).message}`);
            setTimeout(() => void this.provisionAdmin(admin, attempt + 1), KEYCLOAK_RETRY_MS);
        }
    }
}
