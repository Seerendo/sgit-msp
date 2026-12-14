import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsArray, IsBoolean, IsDateString, IsEnum, IsIn, IsOptional, IsUUID, ValidateIf } from 'class-validator';

import { InventoryContext, PaginationDto } from 'lib/shared';

const toArray = ({ value }) => (value === undefined ? undefined : Array.isArray(value) ? value : String(value).split(','));

export class ReportQueryDto extends PaginationDto {
    @ApiPropertyOptional({ type: [String], description: 'IDs de unidades (separados por coma)' })
    @IsOptional()
    @Transform(toArray)
    @IsArray()
    @IsUUID('all', { each: true })
    unitIds?: string[];

    @ApiPropertyOptional({ enum: InventoryContext })
    @IsOptional()
    @IsEnum(InventoryContext)
    context?: InventoryContext;

    @ApiPropertyOptional({ description: 'Estado del equipo (catálogo EQUIPMENT_STATUS)' })
    @IsOptional()
    @IsUUID()
    statusId?: string;

    @ApiPropertyOptional({
        enum: ['current', 'draft', 'history'],
        default: 'current',
        description: 'current: aprobada vigente · draft: borrador · history: aprobada vigente a la fecha `asOf`',
    })
    @IsOptional()
    @IsIn(['current', 'draft', 'history'])
    version?: 'current' | 'draft' | 'history';

    @ApiPropertyOptional({ description: 'Fecha de corte (YYYY-MM-DD); obligatoria con version=history', example: '2026-12-31' })
    @ValidateIf((o) => o.version === 'history')
    @IsDateString({ strict: true }, { message: 'asOf debe ser una fecha (YYYY-MM-DD)' })
    asOf?: string;

    @ApiPropertyOptional({ description: 'Territorio: unidad (Dirección Provincial, Oficina Técnica…) cuyas unidades descendientes se incluyen' })
    @IsOptional()
    @IsUUID()
    territoryUnitId?: string;
}

export class ExportReportDto extends ReportQueryDto {
    @ApiPropertyOptional({ description: 'Incluir campos sensibles (requiere permiso REPORT:sensitive)' })
    @IsOptional()
    @IsBoolean()
    includeSensitive?: boolean;
}
