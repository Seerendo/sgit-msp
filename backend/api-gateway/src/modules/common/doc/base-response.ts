import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

import { JSend, StatusEnum } from 'lib/shared';

export class SuccessResponse implements JSend {
    @ApiProperty({ example: 'success', enum: StatusEnum })
    status: StatusEnum;

    @ApiProperty({ description: 'Datos del resultado de la solicitud.' })
    data: any;
}

export class ErrorResponse implements JSend {
    @ApiProperty({ example: 'error', enum: StatusEnum })
    status: StatusEnum;

    @ApiPropertyOptional()
    data?: any;

    @ApiPropertyOptional()
    message?: string;

    @ApiPropertyOptional()
    code?: number;
}

export class FailResponse implements JSend {
    @ApiProperty({ example: 'fail', enum: StatusEnum })
    status: StatusEnum;

    @ApiPropertyOptional({ description: 'Detalles del fallo controlado (validaciones, pendientes, etc.).' })
    data?: any;

    @ApiPropertyOptional()
    message?: string;

    @ApiPropertyOptional()
    code?: number;
}
