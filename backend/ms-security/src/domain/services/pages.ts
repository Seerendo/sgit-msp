import type { Page, Pagination } from '../interfaces/user.interface';

export function toPage<T>(items: T[], totalCount: number, pagination: Pagination): Page<T> {
    return { items, page: pagination.page, size: pagination.size, totalCount, totalPages: Math.ceil(totalCount / pagination.size) };
}
