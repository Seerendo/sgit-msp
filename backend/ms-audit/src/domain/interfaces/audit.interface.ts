export interface IAuditSearch {
    actor?: string;
    action?: string;
    entity?: string;
    entityId?: string;
    unitId?: string;
    from?: string;
    to?: string;
    page?: number;
    size?: number;
}
