import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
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

import { InventoryContext } from 'lib/shared/constants/inventory-contexts';
import { EvaluationAnswer } from 'lib/shared/constants/inventory.enums';

/** Control de concurrencia (RN-14): versión del borrador que el cliente editó. */
class RowVersionDto {
    @ApiPropertyOptional({ description: 'row_version del borrador leído por el cliente' })
    @IsOptional()
    @IsInt()
    rowVersion?: number;
}

export class VersionQueryDto {
    @ApiPropertyOptional({ description: '"draft", "current" o el UUID de una versión', default: 'draft' })
    @IsOptional()
    @Matches(/^(draft|current|[0-9a-f-]{36})$/i)
    version?: string;
}

export class AnswerDto {
    @ApiProperty({ example: 'F' })
    @IsString()
    @MaxLength(5)
    questionCode: string;

    @ApiProperty({ enum: EvaluationAnswer })
    @IsEnum(EvaluationAnswer)
    answer: EvaluationAnswer;

    @ApiPropertyOptional({ description: 'Obligatoria si la respuesta es NA' })
    @IsOptional()
    @IsString()
    @MaxLength(500)
    justification?: string;
}

export class SaveEvaluationDto extends RowVersionDto {
    @ApiProperty({ type: [AnswerDto] })
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => AnswerDto)
    answers: AnswerDto[];

    @ApiPropertyOptional({ description: 'Declara el contexto completo como "No aplica" (sin registros)' })
    @IsOptional()
    @IsBoolean()
    notApplicable?: boolean;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    @MaxLength(500)
    notApplicableJustification?: string;
}

export class CreateEquipmentDto extends RowVersionDto {
    @ApiProperty({ enum: InventoryContext })
    @IsEnum(InventoryContext)
    context: InventoryContext;

    @ApiProperty({ description: 'Atributos según la definición del contexto (GET /inventories/contexts)' })
    @IsObject()
    attributes: Record<string, any>;
}

export class GroupedItemDto {
    @ApiProperty()
    @IsString()
    @IsNotEmpty()
    @MaxLength(80)
    code: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    @MaxLength(100)
    serialNumber?: string;
}

/** INV-09: características comunes + código/serie individuales. */
export class CreateGroupedEquipmentDto extends RowVersionDto {
    @ApiProperty({ enum: InventoryContext })
    @IsEnum(InventoryContext)
    context: InventoryContext;

    @ApiProperty()
    @IsObject()
    common: Record<string, any>;

    @ApiProperty({ type: [GroupedItemDto] })
    @IsArray()
    @ArrayMinSize(1)
    @ArrayMaxSize(500)
    @ValidateNested({ each: true })
    @Type(() => GroupedItemDto)
    items: GroupedItemDto[];
}

export class UpdateEquipmentDto extends RowVersionDto {
    @ApiProperty()
    @IsObject()
    attributes: Record<string, any>;
}

export class SaveLanDto extends RowVersionDto {
    @ApiProperty({ type: [Object] })
    @IsArray()
    @ArrayMaxSize(100)
    @IsObject({ each: true })
    // Sin @Type, enableImplicitConversion convierte cada elemento en un arreglo vacío (el tipo reflejado es Array).
    @Type(() => Object)
    aggregates: Record<string, any>[];
}

export class SaveInternetLinkDto extends RowVersionDto {
    @ApiProperty()
    @IsObject()
    attributes: Record<string, any>;
}

export class SubmitDto {
    @ApiProperty()
    @IsInt()
    rowVersion: number;
}

export class DashboardQueryDto {
    @ApiPropertyOptional()
    @IsOptional()
    @IsUUID()
    unitId?: string;
}

export class EquipmentSearchDto {
    @ApiProperty()
    @IsString()
    @MaxLength(80)
    code: string;
}
