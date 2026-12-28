import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsEnum, IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

import { TransferStatus } from 'lib/shared/constants/inventory.enums';
import { PaginationDto } from 'lib/shared/dtos/pagination.dto';

export class TransferQueryDto extends PaginationDto {
    @ApiPropertyOptional({ enum: TransferStatus })
    @IsOptional()
    @IsEnum(TransferStatus)
    status?: TransferStatus;

    @ApiPropertyOptional({ enum: ['in', 'out'] })
    @IsOptional()
    @IsIn(['in', 'out'])
    direction?: 'in' | 'out';

    @ApiPropertyOptional()
    @IsOptional()
    @IsUUID()
    equipmentId?: string;
}

/** TRA-01 */
export class RequestTransferDto {
    @ApiProperty()
    @IsUUID()
    equipmentId: string;

    @ApiProperty()
    @IsUUID()
    destinationUnitId: string;

    @ApiProperty({ example: '2026-12-15' })
    @IsDateString()
    transferDate: string;

    @ApiProperty({ description: 'Motivo (catálogo TRANSFER_REASON)' })
    @IsUUID()
    reasonId: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    @MaxLength(1000)
    notes?: string;
}

/** TRA-02 */
export class ReceiveTransferDto {
    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    @MaxLength(1000)
    notes?: string;
}
