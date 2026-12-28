// Formato de respuesta JSend (https://github.com/omniti-labs/jsend)
export enum StatusEnum {
    SUCCESS = 'success',
    FAIL = 'fail',
    ERROR = 'error',
}

export interface JSend {
    status: StatusEnum;
    code?: number;
    data?: unknown;
    message?: string;
}
