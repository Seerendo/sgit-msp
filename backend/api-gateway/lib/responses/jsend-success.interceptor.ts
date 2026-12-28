import { HttpStatus, Injectable } from '@nestjs/common';
import type { CallHandler, ExecutionContext, NestInterceptor } from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import { map } from 'rxjs';
import type { Observable } from 'rxjs';
import { StatusEnum } from './jsend.interface';
import type { JSend } from './jsend.interface';

const SUCCESS_MESSAGES: Record<number, string> = {
    [HttpStatus.OK]: 'Operación exitosa',
    [HttpStatus.CREATED]: 'Recurso creado exitosamente',
    [HttpStatus.ACCEPTED]: 'Solicitud aceptada',
};

// Envuelve toda respuesta exitosa: { status: 'success', code, message, data }
@Injectable()
export class JSendSuccessInterceptor implements NestInterceptor {
    intercept(context: ExecutionContext, next: CallHandler): Observable<JSend> {
        const response = context.switchToHttp().getResponse<FastifyReply>();
        return next.handle().pipe(
            map((data: unknown) => {
                const code = response.statusCode;
                return { status: StatusEnum.SUCCESS, code, message: SUCCESS_MESSAGES[code] ?? 'Operación exitosa', data };
            }),
        );
    }
}
