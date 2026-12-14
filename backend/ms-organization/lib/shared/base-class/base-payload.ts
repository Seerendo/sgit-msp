import { AuthUser } from '../interfaces/auth-user.interface';

/** Sobre estándar gateway -> microservicio: datos + usuario que ejecuta la acción. */
export class BasePayload<T = any> {
    data: T;
    user?: AuthUser;
}
