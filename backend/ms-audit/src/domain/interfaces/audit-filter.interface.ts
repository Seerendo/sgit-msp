export interface AuditFilter {
    actor?: string;
    action?: string;
    entity?: string;
    entityId?: string;
    unitId?: string;
    from?: string;
    to?: string;
    // Unidades visibles para el usuario; null = sin restricción (administrador)
    unitScope: string[] | null;
}

export interface Pagination {
    page: number;
    size: number;
}

// Forma de página que ya consume el frontend: se conserva totalCount y totalPages
export interface Page<T> {
    items: T[];
    page: number;
    size: number;
    totalCount: number;
    totalPages: number;
}
