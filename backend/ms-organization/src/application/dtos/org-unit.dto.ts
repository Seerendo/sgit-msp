import { Transform, Type } from 'class-transformer';
import {
    ArrayMaxSize,
    IsArray,
    IsBoolean,
    IsEnum,
    IsInt,
    IsNotEmpty,
    IsOptional,
    IsString,
    IsUUID,
    Max,
    MaxLength,
    Min,
    ValidateIf,
} from 'class-validator';
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from '../../domain/constants/pagination';
import { UnitType } from '../../domain/constants/unit-types';

// Tope de unidades consultadas por id de una vez (asignaciones de un usuario, unidades de un reporte)
const MAX_IDS = 1000;

const toBoolean = ({ value }: { value: unknown }): unknown => value === true || value === 'true';

export class SearchUnitsDto {
    @IsOptional()
    @IsEnum(UnitType)
    type?: UnitType;

    @IsOptional()
    @IsUUID()
    parentId?: string;

    @IsOptional()
    @IsUUID()
    ancestorId?: string;

    @IsOptional()
    @IsString()
    @MaxLength(100)
    search?: string;

    @IsOptional()
    @Transform(toBoolean)
    @IsBoolean()
    onlyAssigned?: boolean;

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

export class UnitIdDto {
    @IsUUID()
    id: string;
}

export class UnitChildrenDto {
    // null = unidades raíz
    @ValidateIf((_object, value) => value !== null)
    @IsUUID()
    parentId: string | null;
}

export class UnitsByIdsDto {
    @IsArray()
    @ArrayMaxSize(MAX_IDS)
    @IsUUID('all', { each: true })
    ids: string[];
}

export class UnitTerritoryDto {
    @IsUUID()
    unitId: string;
}

export class CreateUnitDto {
    @IsEnum(UnitType)
    type: UnitType;

    @IsString()
    @IsNotEmpty()
    @MaxLength(30)
    officialCode: string;

    @IsString()
    @IsNotEmpty()
    @MaxLength(200)
    name: string;

    @IsOptional()
    @IsUUID()
    parentId?: string;

    @IsOptional()
    @IsUUID()
    typologyId?: string;

    @IsOptional()
    @IsBoolean()
    active?: boolean;
}

export class UpdateUnitDto {
    @IsUUID()
    id: string;

    @IsOptional()
    @IsString()
    @IsNotEmpty()
    @MaxLength(30)
    officialCode?: string;

    @IsOptional()
    @IsString()
    @IsNotEmpty()
    @MaxLength(200)
    name?: string;

    @IsOptional()
    @IsUUID()
    typologyId?: string;

    @IsOptional()
    @IsBoolean()
    active?: boolean;
}
