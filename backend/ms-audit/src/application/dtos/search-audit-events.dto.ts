import { Type } from 'class-transformer';
import { IsInt, IsISO8601, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from '../../domain/constants/pagination';

/** Filtros del historial de auditoría (AUD-01), los mismos que valida el gateway. */
export class SearchAuditEventsDto {
    @IsOptional()
    @IsString()
    @MaxLength(60)
    actor?: string;

    @IsOptional()
    @IsString()
    @MaxLength(60)
    action?: string;

    @IsOptional()
    @IsString()
    @MaxLength(60)
    entity?: string;

    @IsOptional()
    @IsString()
    @MaxLength(120)
    entityId?: string;

    @IsOptional()
    @IsUUID()
    unitId?: string;

    @IsOptional()
    @IsISO8601()
    from?: string;

    @IsOptional()
    @IsISO8601()
    to?: string;

    // El gateway acepta un texto de búsqueda genérico en toda paginación; el historial no lo usa
    @IsOptional()
    @IsString()
    @MaxLength(100)
    search?: string;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    page: number = 1;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(MAX_PAGE_SIZE)
    size: number = DEFAULT_PAGE_SIZE;
}
