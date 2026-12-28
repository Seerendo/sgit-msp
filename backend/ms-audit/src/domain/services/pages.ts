import type { Page, Pagination } from '../interfaces/audit-filter.interface';

export function toPage<T>(items: T[], totalCount: number, pagination: Pagination): Page<T> {
    return { items, page: pagination.page, size: pagination.size, totalCount, totalPages: Math.ceil(totalCount / pagination.size) };
}

// Un rango sin uno de sus extremos es válido; con ambos, el inicio no puede ser posterior al fin
export function isValidRange(from: string | undefined, to: string | undefined): boolean {
    return !from || !to || new Date(from).getTime() <= new Date(to).getTime();
}
