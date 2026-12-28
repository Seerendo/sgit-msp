import { IsBoolean, IsEnum, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { CatalogRequestStatus } from '../../domain/constants/catalog-kinds';

export class CreateCatalogRequestDto {
    @IsString()
    @IsNotEmpty()
    @MaxLength(50)
    catalogCode: string;

    @IsString()
    @IsNotEmpty()
    @MaxLength(150)
    proposedValue: string;

    @IsOptional()
    @IsUUID()
    parentItemId?: string;

    @IsOptional()
    @IsString()
    @MaxLength(500)
    reason?: string;
}

export class ListCatalogRequestsDto {
    @IsOptional()
    @IsEnum(CatalogRequestStatus)
    status?: CatalogRequestStatus;
}

export class ResolveCatalogRequestDto {
    @IsUUID()
    id: string;

    @IsBoolean()
    approve: boolean;

    @IsOptional()
    @IsString()
    @MaxLength(500)
    resolution?: string;
}
