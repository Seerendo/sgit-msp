import { ApiProperty, ApiResponse } from '@nestjs/swagger';
import { StatusEnum } from './jsend.interface';
import type { JSend } from './jsend.interface';

class SuccessResponse implements JSend {
    @ApiProperty({ example: 'success', enum: StatusEnum, description: 'Estado de la respuesta.' })
    status: StatusEnum;

    @ApiProperty({ example: 200, description: 'Código de estado HTTP.' })
    code: number;

    @ApiProperty({ type: String, description: 'Mensaje sobre el resultado.' })
    message: string;

    @ApiProperty({ description: 'Datos del resultado.' })
    data: unknown;
}

const ERROR_RESPONSES: Record<number, { description: string; status: StatusEnum; data?: object }> = {
    400: {
        description: 'Bad Request: validación de los datos de entrada',
        status: StatusEnum.FAIL,
        data: { type: 'array', items: { type: 'string' }, description: 'Detalle de cada validación que falló.' },
    },
    401: { description: 'Unauthorized: sesión no válida o expirada', status: StatusEnum.FAIL },
    403: { description: 'Forbidden: sin permiso o unidad no asignada', status: StatusEnum.FAIL },
    404: { description: 'Not Found: el recurso no existe', status: StatusEnum.FAIL },
    409: { description: 'Conflict: conflicto con el estado actual del recurso', status: StatusEnum.FAIL },
    422: { description: 'Unprocessable Entity: la operación no cumple una regla de negocio', status: StatusEnum.FAIL },
    429: { description: 'Too Many Requests: se superó el límite de solicitudes', status: StatusEnum.FAIL },
    500: { description: 'Internal Server Error: fallo interno', status: StatusEnum.ERROR },
    503: { description: 'Service Unavailable: el microservicio no responde', status: StatusEnum.ERROR },
};

const errorSchema = (httpStatus: number, status: StatusEnum, data?: object) => ({
    type: 'object',
    required: ['status', 'code', 'message'],
    properties: {
        status: { type: 'string', enum: [status], example: status },
        code: { type: 'integer', example: httpStatus },
        message: { type: 'string' },
        data: data ?? { description: 'Detalle para el cliente (p. ej. rowVersion vigente) o causa fuera de producción.' },
    },
});

const DEFAULT_STATUSES = [200, 400, 401, 403, 429, 500, 503];

// Documenta las respuestas comunes más las propias del endpoint (404, 409, 422…) con el status JSend de cada código
export const SwaggerResponses = (overrides: { status: number; description?: string }[] = []): MethodDecorator => {
    return (target: object, key: string | symbol, descriptor: PropertyDescriptor) => {
        const statuses = [...new Set([...DEFAULT_STATUSES, ...overrides.map((item) => item.status)])].sort((a, b) => a - b);
        for (const httpStatus of statuses) {
            const description = overrides.find((item) => item.status === httpStatus)?.description;
            if (httpStatus === 200) {
                ApiResponse({ status: 200, description: description ?? 'Success', type: SuccessResponse })(target, key, descriptor);
                continue;
            }
            const base = ERROR_RESPONSES[httpStatus];
            ApiResponse({
                status: httpStatus,
                description: description ?? base?.description ?? `Respuesta ${httpStatus}`,
                schema: errorSchema(httpStatus, base?.status ?? StatusEnum.FAIL, base?.data),
            })(target, key, descriptor);
        }
    };
};
