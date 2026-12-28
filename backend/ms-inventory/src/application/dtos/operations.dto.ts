import { Transform, Type } from 'class-transformer';
import {
    ArrayMaxSize,
    ArrayMinSize,
    IsArray,
    IsBase64,
    IsBoolean,
    IsDateString,
    IsEnum,
    IsIn,
    IsInt,
    IsNotEmpty,
    IsOptional,
    IsString,
    IsUUID,
    Matches,
    MaxLength,
    ValidateIf,
    ValidateNested,
} from 'class-validator';
import { InventoryContext } from '../../domain/constants/inventory-contexts';
import { TransferStatus } from '../../domain/constants/inventory-status';
import { PageDto, UnitDto } from './common.dto';

const toArray = ({ value }: { value: unknown }): unknown => (typeof value === 'string' ? value.split(',') : value);

export class ListPendingReviewsDto extends PageDto {
    @IsOptional()
    @IsUUID()
    unitId?: string;
}

export class ObservationDto {
    @IsOptional()
    @IsEnum(InventoryContext)
    context?: InventoryContext;

    @IsString()
    @IsNotEmpty()
    @MaxLength(2000)
    observation: string;
}

// REV-02: devolución con observación obligatoria
export class CreateReviewReturnDto {
    @IsUUID()
    versionId: string;

    @IsArray()
    @ArrayMinSize(1)
    @ArrayMaxSize(100)
    @ValidateNested({ each: true })
    @Type(() => ObservationDto)
    observations: ObservationDto[];
}

// TRA-01
export class CreateTransferDto {
    @IsUUID()
    equipmentId: string;

    @IsUUID()
    destinationUnitId: string;

    @IsDateString()
    transferDate: string;

    @IsUUID()
    reasonId: string;

    @IsOptional()
    @IsString()
    @MaxLength(1000)
    notes?: string;
}

export class TransferIdDto {
    @IsUUID()
    transferId: string;
}

// TRA-02
export class CreateTransferReceiptDto extends TransferIdDto {
    @IsOptional()
    @IsString()
    @MaxLength(1000)
    notes?: string;
}

export class ListTransfersDto extends PageDto {
    @IsOptional()
    @IsEnum(TransferStatus)
    status?: TransferStatus;

    @IsOptional()
    @IsIn(['in', 'out'])
    direction?: 'in' | 'out';

    @IsOptional()
    @IsUUID()
    equipmentId?: string;
}

export class SearchEquipmentDto extends UnitDto {
    @IsString()
    @MaxLength(80)
    code: string;
}

export class ImportTemplateDto {
    @IsEnum(InventoryContext)
    context: InventoryContext;
}

// IMP-01: archivo .xlsx en base64
export class VerifyImportDto extends UnitDto {
    @IsEnum(InventoryContext)
    context: InventoryContext;

    @IsString()
    @Matches(/\.xlsx$/i, { message: 'Solo se aceptan archivos .xlsx' })
    @MaxLength(255)
    fileName: string;

    @IsNotEmpty()
    @IsBase64()
    contentBase64: string;
}

export class CreateImportDto {
    @IsUUID()
    batchId: string;

    @IsInt()
    rowVersion: number;
}

export class SearchInventoryDto extends PageDto {
    @IsOptional()
    @Transform(toArray)
    @IsArray()
    @ArrayMaxSize(1000)
    @IsUUID('all', { each: true })
    unitIds?: string[];

    @IsOptional()
    @IsEnum(InventoryContext)
    context?: InventoryContext;

    @IsOptional()
    @IsUUID()
    statusId?: string;

    // current: aprobada vigente · draft: borrador · history: aprobada vigente a la fecha asOf
    @IsOptional()
    @IsIn(['current', 'draft', 'history'])
    version?: 'current' | 'draft' | 'history';

    // Fecha de corte (YYYY-MM-DD) para version = history
    @ValidateIf((dto: SearchInventoryDto) => dto.version === 'history' || dto.asOf !== undefined)
    @IsDateString({ strict: true }, { message: 'asOf debe ser una fecha (YYYY-MM-DD)' })
    asOf?: string;

    // Unidad territorial: incluye todas sus unidades descendientes
    @IsOptional()
    @IsUUID()
    territoryUnitId?: string;

    @IsOptional()
    @IsString()
    @MaxLength(80)
    search?: string;
}

export class GenerateReportDto extends SearchInventoryDto {
    @IsOptional()
    @IsBoolean()
    includeSensitive?: boolean;
}
