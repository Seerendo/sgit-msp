import { ApiResponse } from '@nestjs/swagger';

import { ErrorResponse, FailResponse } from '../doc/base-response';

const defaultResponses = [
    { status: 400, description: 'Bad Request: validación de datos de entrada', type: FailResponse },
    { status: 401, description: 'Unauthorized: sesión no válida', type: FailResponse },
    { status: 403, description: 'Forbidden: sin permiso o unidad no asignada', type: FailResponse },
    { status: 500, description: 'Internal Server Error', type: ErrorResponse },
];

export const SwaggerResponses = (responses?: { status: number; description: string; type?: any }[]): MethodDecorator => {
    return (target: any, key: string | symbol, descriptor: PropertyDescriptor) => {
        const merged = responses ? [...defaultResponses, ...responses] : defaultResponses;
        merged.forEach((r) => ApiResponse({ status: r.status, description: r.description, type: r.type })(target, key, descriptor));
    };
};
