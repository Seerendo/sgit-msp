import { TypeOrmModuleOptions } from '@nestjs/typeorm';

/**
 * Cada microservicio usa la misma instancia PostgreSQL pero su propio schema (bounded context).
 * Las referencias entre schemas se hacen por UUID, nunca con FK cruzadas.
 */
export function buildDataSourceConfig(schema: string): TypeOrmModuleOptions {
    const { DB_HOST, DB_PORT, DB_USER, DB_PASS, DB_NAME, DB_SYNCHRONIZE, DB_LOGGING } = process.env;
    return {
        type: 'postgres',
        host: DB_HOST,
        port: parseInt(DB_PORT || '5432', 10),
        username: DB_USER,
        password: DB_PASS,
        database: DB_NAME,
        schema,
        autoLoadEntities: true,
        synchronize: DB_SYNCHRONIZE === 'true',
        logging: DB_LOGGING === 'true',
    };
}
