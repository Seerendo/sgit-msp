import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

import { PaginationDto } from 'lib/shared/dtos/pagination.dto';

/** AUD-01 */
export class AuditQueryDto extends PaginationDto {
    @ApiPropertyOptional({ description: 'Usuario (actor)' })
    @IsOptional()
    @IsString()
    @MaxLength(60)
    actor?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    @MaxLength(60)
    action?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    entity?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    entityId?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsUUID()
    unitId?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsDateString()
    from?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsDateString()
    to?: string;
}
