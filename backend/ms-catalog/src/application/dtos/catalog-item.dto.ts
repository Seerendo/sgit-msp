import { Transform } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

// Código de catálogo (OWNER, BRAND, MODEL…)
const CODE_MAX_LENGTH = 50;
// Tope de valores consultados de una vez por ms-inventory (un registro trae pocas referencias a catálogos)
const MAX_IDS = 500;

export class ListCatalogItemsDto {
    @IsString()
    @IsNotEmpty()
    @MaxLength(CODE_MAX_LENGTH)
    catalogCode: string;

    @IsOptional()
    @IsUUID()
    parentItemId?: string;

    @IsOptional()
    @IsString()
    @MaxLength(150)
    search?: string;

    @IsOptional()
    @Transform(({ value }) => value === true || value === 'true')
    @IsBoolean()
    includeInactive?: boolean;
}

export class CatalogItemsByIdsDto {
    @IsArray()
    @ArrayMaxSize(MAX_IDS)
    @IsUUID('all', { each: true })
    ids: string[];
}

export class CreateCatalogItemDto {
    @IsString()
    @IsNotEmpty()
    @MaxLength(CODE_MAX_LENGTH)
    catalogCode: string;

    @IsString()
    @IsNotEmpty()
    @MaxLength(150)
    name: string;

    @IsOptional()
    @IsUUID()
    parentItemId?: string;

    @IsOptional()
    @IsBoolean()
    active?: boolean;
}

export class UpdateCatalogItemDto {
    @IsUUID()
    id: string;

    @IsOptional()
    @IsString()
    @IsNotEmpty()
    @MaxLength(150)
    name?: string;

    @IsOptional()
    @IsBoolean()
    active?: boolean;
}
