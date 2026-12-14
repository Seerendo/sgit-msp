import { HttpStatus } from '@nestjs/common';
import { RpcException } from '@nestjs/microservices';

export interface ErrorDescription {
    location?: string;
    function?: string;
    error?: Error | string;
    details?: any;
}

/** Excepción estándar de microservicio; el gateway la traduce a HttpException (handleProxySendError). */
export class RpcBaseException extends RpcException {
    constructor(message: string | string[], httpStatus: number, cause?: ErrorDescription) {
        super({ message, httpStatus, cause });
    }
}

export class RpcNotFoundException extends RpcBaseException {
    constructor(message: string) {
        super(message, HttpStatus.NOT_FOUND);
    }
}

export class RpcConflictException extends RpcBaseException {
    constructor(message: string, details?: any) {
        super(message, HttpStatus.CONFLICT, details ? { details } : undefined);
    }
}

export class RpcBadRequestException extends RpcBaseException {
    constructor(message: string | string[], details?: any) {
        super(message, HttpStatus.BAD_REQUEST, details ? { details } : undefined);
    }
}

export class RpcForbiddenException extends RpcBaseException {
    constructor(message = 'No tiene permisos para realizar esta acción') {
        super(message, HttpStatus.FORBIDDEN);
    }
}
