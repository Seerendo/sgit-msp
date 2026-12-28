import { ApiProperty } from '@nestjs/swagger';
import { IsBase64, IsEnum, IsInt, IsNotEmpty, IsString, IsUUID, Matches, MaxLength } from 'class-validator';

import { InventoryContext } from 'lib/shared/constants/inventory-contexts';

/** IMP-01: archivo .xlsx en base64 (máx. ~10 MB). */
export class ValidateImportDto {
    @ApiProperty()
    @IsUUID()
    unitId: string;

    @ApiProperty({ enum: InventoryContext })
    @IsEnum(InventoryContext)
    context: InventoryContext;

    @ApiProperty({ example: 'equipos.xlsx' })
    @IsString()
    @Matches(/\.xlsx$/i, { message: 'Solo se aceptan archivos .xlsx' })
    @MaxLength(255)
    fileName: string;

    @ApiProperty()
    @IsNotEmpty()
    @IsBase64()
    contentBase64: string;
}

export class ConfirmImportDto {
    @ApiProperty()
    @IsInt()
    rowVersion: number;
}
