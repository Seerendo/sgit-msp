import type { TransferStatus } from '../constants/inventory-status';
import type { Pagination } from './inventory.interface';

/** Traslado de equipo entre unidades (TRA-01/TRA-02). Sustituye a la eliminación (RN-10). */
export interface Transfer {
    id: string;
    createdAt: string;
    updatedAt: string;
    rowVersion: number;
    equipmentId: string;
    equipmentCode: string;
    originUnitId: string;
    destinationUnitId: string;
    status: TransferStatus;
    transferDate: string;
    reasonId: string;
    notes: string | null;
    requestedBy: string;
    requestedByUsername: string;
    receivedBy: string | null;
    receivedByUsername: string | null;
    receivedAt: string | null;
    receptionNotes: string | null;
}

export type NewTransfer = Pick<
    Transfer,
    | 'equipmentId'
    | 'equipmentCode'
    | 'originUnitId'
    | 'destinationUnitId'
    | 'transferDate'
    | 'reasonId'
    | 'notes'
    | 'requestedBy'
    | 'requestedByUsername'
>;

export interface TransferReception {
    by: string;
    username: string;
    notes: string | null;
}

export interface TransferFilter {
    status?: TransferStatus;
    // in: hacia las unidades del alcance · out: desde ellas · ausente: ambos sentidos
    direction?: 'in' | 'out';
    equipmentId?: string;
    // null = sin restricción por unidad
    unitScope: string[] | null;
}

// Token de inyección: las interfaces no existen en tiempo de ejecución
export const TRANSFER_REPOSITORY = Symbol('TRANSFER_REPOSITORY');

/** Puerto de traslados fuera de una transacción de inventario. */
export interface TransferRepository {
    findById(id: string): Promise<Transfer | null>;
    existsPending(equipmentId: string): Promise<boolean>;
    create(transfer: NewTransfer): Promise<Transfer>;
    cancel(id: string): Promise<Transfer>;
    // Más recientes primero
    findPage(filter: TransferFilter, pagination: Pagination): Promise<[Transfer[], number]>;
}
