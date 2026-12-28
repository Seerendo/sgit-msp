import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, IsEnum, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength, ValidateNested } from 'class-validator';

import { InventoryContext } from 'lib/shared/constants/inventory-contexts';
import { PaginationDto } from 'lib/shared/dtos/pagination.dto';

export class PendingQueryDto extends PaginationDto {
    @ApiPropertyOptional()
    @IsOptional()
    @IsUUID()
    unitId?: string;
}

export class ObservationDto {
    @ApiPropertyOptional({ enum: InventoryContext })
    @IsOptional()
    @IsEnum(InventoryContext)
    context?: InventoryContext;

    @ApiProperty()
    @IsString()
    @IsNotEmpty()
    @MaxLength(2000)
    observation: string;
}

/** REV-02: observación obligatoria. */
export class ReturnInventoryDto {
    @ApiProperty({ type: [ObservationDto] })
    @IsArray()
    @ArrayMinSize(1)
    @ValidateNested({ each: true })
    @Type(() => ObservationDto)
    observations: ObservationDto[];
}
