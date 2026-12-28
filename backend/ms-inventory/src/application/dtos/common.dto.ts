import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from '../../domain/constants/pagination';

export class PageDto {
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

export class UnitDto {
    @IsUUID()
    unitId: string;
}

// Control de concurrencia (RN-14): versión del borrador que el cliente editó
export class DraftEditDto extends UnitDto {
    @IsOptional()
    @IsInt()
    rowVersion?: number;
}

export class VersionIdDto {
    @IsUUID()
    versionId: string;
}
