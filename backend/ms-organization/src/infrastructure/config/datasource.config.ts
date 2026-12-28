import type { ConfigService } from '@nestjs/config';
import type { TypeOrmModuleOptions } from '@nestjs/typeorm';
import type { LoggerOptions } from 'typeorm';
import { SafeTypeOrmLogger } from './typeorm.logger';

// Schema propio de este microservicio (bounded context) en la instancia PostgreSQL compartida
const DB_SCHEMA = 'organization';

export const dataSourceConfig = (config: ConfigService): TypeOrmModuleOptions => {
    const logging: LoggerOptions = config.get<string>('NODE_ENV') === 'production' ? ['error', 'warn'] : ['error', 'warn', 'log'];
    return {
        type: 'postgres',
        host: config.getOrThrow<string>('DB_HOST'),
        port: parseInt(config.get<string>('DB_PORT', '5432'), 10),
        username: config.getOrThrow<string>('DB_USER'),
        password: config.getOrThrow<string>('DB_PASSWORD'),
        database: config.getOrThrow<string>('DB_NAME'),
        schema: DB_SCHEMA,
        autoLoadEntities: true,
        // Las tablas se crean con backend/db-init/*.sql: TypeORM nunca debe crearlas ni alterarlas
        synchronize: false,
        migrationsRun: false,
        logging,
        // Nunca registra los parámetros de las consultas
        logger: new SafeTypeOrmLogger(logging),
    };
};
