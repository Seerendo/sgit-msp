import { ExecutionContext, Logger } from '@nestjs/common';
import { FastifyReply, FastifyRequest } from 'fastify';

import { JSend, StatusEnum } from 'lib/shared';

export class HandlerSuccessResponse {
    private readonly className: string;
    private readonly methodName: string;

    constructor(private readonly obj: { request: FastifyRequest; response: FastifyReply; context?: ExecutionContext }) {
        this.className = obj.context?.getClass()?.name || '';
        this.methodName = obj.context?.getHandler()?.name || '';
    }

    handlerSuccessResponses(data: any): JSend {
        const { request, response } = this.obj;
        Logger.log({
            request: { id: request.id, method: request.method, url: request.url, user: (request as any).user?.username ?? 'anónimo' },
            context: this.className,
            action: this.methodName,
            status: response?.statusCode || 200,
            requestTime: Date.now() - ((request.raw as any).time || Date.now()),
            message: 'request completed',
        });
        return { status: StatusEnum.SUCCESS, data };
    }
}
