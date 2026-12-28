import { ApiProperty, ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsEnum, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

import { InventoryContext } from 'lib/shared/constants/inventory-contexts';
import { UnitType } from 'lib/shared/constants/organization.enums';
import { PaginationDto } from 'lib/shared/dtos/pagination.dto';

export class UnitQueryDto extends PaginationDto {
    @ApiPropertyOptional({ enum: UnitType })
    @IsOptional()
    @IsEnum(UnitType)
    type?: UnitType;

    @ApiPropertyOptional()
    @IsOptional()
    @IsUUID()
    parentId?: string;

    @ApiPropertyOptional({ description: 'Descendientes de esta unidad' })
    @IsOptional()
    @IsUUID()
    ancestorId?: string;

    @ApiPropertyOptional({ description: 'Solo unidades asignadas al usuario' })
    @IsOptional()
    @Transform(({ value }) => value === true || value === 'true')
    @IsBoolean()
    onlyAssigned?: boolean;
}

export class CreateUnitDto {
    @ApiProperty({ enum: UnitType })
    @IsEnum(UnitType)
    type: UnitType;

    @ApiProperty({ description: 'Código oficial / unicódigo' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(30)
    officialCode: string;

    @ApiProperty()
    @IsString()
    @IsNotEmpty()
    @MaxLength(200)
    name: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsUUID()
    parentId?: string;

    @ApiPropertyOptional({ description: 'Tipología del establecimiento (catálogo)' })
    @IsOptional()
    @IsUUID()
    typologyId?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsBoolean()
    active?: boolean;
}

export class UpdateUnitDto extends PartialType(OmitType(CreateUnitDto, ['type', 'parentId'] as const)) {}

export class SetContextConfigDto {
    @ApiProperty({ enum: UnitType })
    @IsEnum(UnitType)
    unitType: UnitType;

    @ApiProperty({ enum: InventoryContext })
    @IsEnum(InventoryContext)
    context: InventoryContext;

    @ApiProperty()
    @IsBoolean()
    enabled: boolean;
}
