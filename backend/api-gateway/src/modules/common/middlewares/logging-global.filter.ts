import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { FastifyReply, FastifyRequest } from 'fastify';

import { HandlerCustomResponses } from './helpers/handler-errors-response';

@Catch()
export class LoggingGlobalFilter implements ExceptionFilter {
    catch(exception: unknown, host: ArgumentsHost) {
        const context = host.switchToHttp();
        const request = context.getRequest<FastifyRequest>();
        const response = context.getResponse<FastifyReply>();

        const httpException =
            exception instanceof HttpException
                ? exception
                : (Logger.error({ message: (exception as Error)?.message, stack: (exception as Error)?.stack }, 'Unhandled'),
                  new HttpException('Error interno del servidor', HttpStatus.INTERNAL_SERVER_ERROR));

        const handler = new HandlerCustomResponses({ request, response, exception: httpException });
        response.status(handler.handlerCustomStatus()).send(handler.handlerErrorResponses());
    }
}
