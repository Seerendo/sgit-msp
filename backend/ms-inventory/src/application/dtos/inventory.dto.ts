import { Type } from 'class-transformer';
import {
    ArrayMaxSize,
    ArrayMinSize,
    IsArray,
    IsBoolean,
    IsEnum,
    IsInt,
    IsNotEmpty,
    IsObject,
    IsOptional,
    IsString,
    IsUUID,
    Matches,
    MaxLength,
    ValidateNested,
} from 'class-validator';
import { InventoryContext } from '../../domain/constants/inventory-contexts';
import { EvaluationAnswer } from '../../domain/constants/inventory-status';
import type { Attributes } from '../../domain/interfaces/inventory.interface';
import { DraftEditDto, UnitDto } from './common.dto';

export class DashboardDto {
    @IsOptional()
    @IsUUID()
    unitId?: string;
}

// draft | current | id de versión
export class VersionedContextDto extends UnitDto {
    @IsEnum(InventoryContext)
    context: InventoryContext;

    @IsOptional()
    @Matches(/^(draft|current|[0-9a-f-]{36})$/i)
    version?: string;
}

export class AnswerDto {
    @IsString()
    @MaxLength(5)
    questionCode: string;

    @IsEnum(EvaluationAnswer)
    answer: EvaluationAnswer;

    @IsOptional()
    @IsString()
    @MaxLength(500)
    justification?: string;
}

export class UpdateEvaluationDto extends DraftEditDto {
    @IsEnum(InventoryContext)
    context: InventoryContext;

    @IsArray()
    @ArrayMaxSize(100)
    @ValidateNested({ each: true })
    @Type(() => AnswerDto)
    answers: AnswerDto[];

    // Declaración "No aplica" del contexto completo (contextos de registros sin elementos)
    @IsOptional()
    @IsBoolean()
    notApplicable?: boolean;

    @IsOptional()
    @IsString()
    @MaxLength(500)
    notApplicableJustification?: string;
}

export class CreateEquipmentDto extends DraftEditDto {
    @IsEnum(InventoryContext)
    context: InventoryContext;

    @IsObject()
    attributes: Attributes;
}

export class GroupedItemDto {
    @IsString()
    @IsNotEmpty()
    @MaxLength(80)
    code: string;

    @IsOptional()
    @IsString()
    @MaxLength(100)
    serialNumber?: string;
}

// INV-09: características comunes + código y serie individuales
export class CreateGroupedEquipmentDto extends DraftEditDto {
    @IsEnum(InventoryContext)
    context: InventoryContext;

    @IsObject()
    common: Attributes;

    @IsArray()
    @ArrayMinSize(1)
    @ArrayMaxSize(500)
    @ValidateNested({ each: true })
    @Type(() => GroupedItemDto)
    items: GroupedItemDto[];
}

export class UpdateEquipmentDto extends DraftEditDto {
    @IsUUID()
    recordId: string;

    @IsObject()
    attributes: Attributes;
}

export class UpdateLanDto extends DraftEditDto {
    @IsArray()
    @ArrayMaxSize(100)
    @IsObject({ each: true })
    // Sin @Type, la conversión implícita convierte cada elemento en un arreglo vacío (el tipo reflejado es Array)
    @Type(() => Object)
    aggregates: Attributes[];
}

export class UpdateInternetLinkDto extends DraftEditDto {
    // Ausente: alta de un enlace nuevo
    @IsOptional()
    @IsUUID()
    linkId?: string;

    @IsObject()
    attributes: Attributes;
}

export class CreateSubmissionDto extends UnitDto {
    @IsInt()
    rowVersion: number;
}

export class VersionDiffDto {
    @IsUUID()
    fromVersionId: string;

    @IsUUID()
    toVersionId: string;
}
