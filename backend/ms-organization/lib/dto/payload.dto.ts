import type { AuthUser } from './auth-user.interface';

/** Sobre de todo mensaje TCP entre el gateway y los microservicios. */
export class PayloadDto<T> {
    // Id de la solicitud HTTP, para correlacionar logs entre servicios
    requestId: string;
    // Datos de la operación (params + query + body ya validados por el gateway)
    body: T;
    // Usuario autenticado que ejecuta la operación; SGIT lo necesita para permisos y alcance por unidad
    user?: AuthUser;
}
