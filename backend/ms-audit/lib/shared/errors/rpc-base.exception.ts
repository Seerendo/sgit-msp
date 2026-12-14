import { HttpStatus } from '@nestjs/common';
import { RpcException } from '@nestjs/microservices';

interface ErrorDescription {
    location?: string;
    function?: string;
    error?: Error | string;
    details?: any;
}

/** Excepción estándar de microservicio; el gateway la traduce a HttpException (handleProxySendError). */
class RpcBaseException extends RpcException {
    constructor(message: string | string[], httpStatus: number, cause?: ErrorDescription) {
        super({ message, httpStatus, cause });
    }
}

export class RpcBadRequestException extends RpcBaseException {
    constructor(message: string | string[], details?: any) {
        super(message, HttpStatus.BAD_REQUEST, details ? { details } : undefined);
    }
}
