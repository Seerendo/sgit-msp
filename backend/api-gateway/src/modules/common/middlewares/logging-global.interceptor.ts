import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { FastifyReply, FastifyRequest } from 'fastify';
import { map, Observable } from 'rxjs';

import { HandlerSuccessResponse } from './helpers/handler-success-response';

@Injectable()
export class LoggingGlobalInterceptor implements NestInterceptor {
    intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
        const request = context.switchToHttp().getRequest<FastifyRequest>();
        const response = context.switchToHttp().getResponse<FastifyReply>();
        (request.raw as any).time = Date.now();
        const handler = new HandlerSuccessResponse({ request, response, context });
        return next.handle().pipe(map((data) => handler.handlerSuccessResponses(data)));
    }
}
