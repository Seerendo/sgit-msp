import { StatusEnum } from '../constants/status.enum';

export interface JSend {
    status: StatusEnum;
    code?: number;
    data?: any;
    message?: string;
}
