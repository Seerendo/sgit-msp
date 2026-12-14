import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsEnum, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class ItemQueryDto {
    @ApiPropertyOptional({ description: 'Filtra por valor padre (ej.: modelos de una marca)' })
    @IsOptional()
    @IsUUID()
    parentItemId?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    search?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @Transform(({ value }) => value === true || value === 'true')
    @IsBoolean()
    includeInactive?: boolean;
}

export class CreateItemDto {
    @ApiProperty()
    @IsString()
    @IsNotEmpty()
    @MaxLength(150)
    name: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsUUID()
    parentItemId?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsBoolean()
    active?: boolean;
}

export class UpdateItemDto {
    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    @IsNotEmpty()
    @MaxLength(150)
    name?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsBoolean()
    active?: boolean;
}

export class CreateCatalogRequestDto {
    @ApiProperty()
    @IsString()
    @IsNotEmpty()
    catalogCode: string;

    @ApiProperty()
    @IsString()
    @IsNotEmpty()
    @MaxLength(150)
    proposedValue: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsUUID()
    parentItemId?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    @MaxLength(500)
    reason?: string;
}

export enum RequestStatusFilter {
    PENDIENTE = 'PENDIENTE',
    APROBADA = 'APROBADA',
    RECHAZADA = 'RECHAZADA',
}

export class RequestQueryDto {
    @ApiPropertyOptional({ enum: RequestStatusFilter })
    @IsOptional()
    @IsEnum(RequestStatusFilter)
    status?: RequestStatusFilter;
}

export class ResolveRequestDto {
    @ApiProperty()
    @IsBoolean()
    approve: boolean;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    @MaxLength(500)
    resolution?: string;
}
