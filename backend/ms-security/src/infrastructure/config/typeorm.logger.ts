import { Logger as NestLogger } from '@nestjs/common';
import type { Logger, LoggerOptions } from 'typeorm';

// Errores que el repositorio convierte en una respuesta esperada: 23505 = unique_violation (registro duplicado → 409)
const EXPECTED_ERRORS: string[] = ['duplicate key value violates unique constraint'];

/** Logger de TypeORM que nunca escribe los parámetros de las consultas. */
export class SafeTypeOrmLogger implements Logger {
    readonly #logger = new NestLogger('TypeORM');

    constructor(private readonly options: LoggerOptions) {}

    logQuery(query: string): void {
        if (this.enabled('query')) this.#logger.debug(query);
    }

    logQueryError(error: string | Error, query: string): void {
        if (!this.enabled('error')) return;
        const message = error instanceof Error ? error.message : error;
        if (EXPECTED_ERRORS.some((code) => message.startsWith(code))) return;
        this.#logger.error({ error: message, query });
    }

    logQuerySlow(time: number, query: string): void {
        this.#logger.warn({ message: 'Consulta lenta', time, query });
    }

    logSchemaBuild(message: string): void {
        if (this.enabled('schema')) this.#logger.log(message);
    }

    logMigration(message: string): void {
        if (this.enabled('migration')) this.#logger.log(message);
    }

    log(level: 'log' | 'info' | 'warn', message: unknown): void {
        if (!this.enabled(level)) return;
        if (level === 'warn') this.#logger.warn(message);
        else this.#logger.log(message);
    }

    private enabled(level: string): boolean {
        if (this.options === 'all' || this.options === true) return true;
        return Array.isArray(this.options) && (this.options as string[]).includes(level);
    }
}
