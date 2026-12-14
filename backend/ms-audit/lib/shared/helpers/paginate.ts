import { Paginated } from '../interfaces/paginated.interface';

export function toPaginated<T>(items: T[], totalCount: number, page = 1, size = 20): Paginated<T> {
    return { items, page, size, totalCount, totalPages: Math.ceil(totalCount / size) || 0 };
}

export function pageParams(page?: number, size?: number) {
    const p = Math.max(1, Number(page) || 1);
    const s = Math.min(100, Math.max(1, Number(size) || 20));
    return { page: p, size: s, skip: (p - 1) * s, take: s };
}
