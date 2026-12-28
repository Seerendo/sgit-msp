import { ValidationPipe } from '@nestjs/common';
import type { ValidationError } from '@nestjs/common';
import { ErrorMessage } from 'lib/errors/error-message.enum';
import { RpcBaseException } from 'lib/errors/rpc-base-exception';

// Mensajes de class-validator; los de objetos anidados llevan la ruta del padre ("address.street must be a string")
function messages(errors: ValidationError[], parent = ''): string[] {
    return errors.flatMap((error) => [
        ...Object.values(error.constraints ?? {}).map((message) => (parent ? `${parent}.${message}` : message)),
        ...messages(error.children ?? [], parent ? `${parent}.${error.property}` : error.property),
    ]);
}

export const rpcValidationPipe = new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
    transformOptions: { enableImplicitConversion: true },
    exceptionFactory: (errors) => {
        const list = messages(errors);
        return new RpcBaseException(
            ErrorMessage.INVALID_PAYLOAD.MSG,
            ErrorMessage.INVALID_PAYLOAD.CODE,
            { location: 'RpcValidationPipe', error: list },
            list,
        );
    },
});
