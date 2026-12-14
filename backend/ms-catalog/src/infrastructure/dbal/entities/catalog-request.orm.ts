import { Column, Entity } from 'typeorm';

import { AuditedEntity } from 'lib/shared/base-class';

export enum CatalogRequestStatus {
    PENDIENTE = 'PENDIENTE',
    APROBADA = 'APROBADA',
    RECHAZADA = 'RECHAZADA',
}

/** Solicitud al administrador para cambios en catálogos institucionales (PDF §01). */
@Entity({ schema: 'catalog', name: 'catalog_request' })
export class CatalogRequestORM extends AuditedEntity {
    @Column({ name: 'catalog_code', type: 'varchar', length: 50 })
    catalogCode: string;

    @Column({ name: 'proposed_value', type: 'varchar', length: 150 })
    proposedValue: string;

    @Column({ name: 'parent_item_id', type: 'uuid', nullable: true })
    parentItemId: string | null;

    @Column({ type: 'text', nullable: true })
    reason: string | null;

    @Column({ type: 'enum', enum: CatalogRequestStatus, enumName: 'catalog_request_status', default: CatalogRequestStatus.PENDIENTE })
    status: CatalogRequestStatus;

    @Column({ name: 'requested_by', type: 'uuid' })
    requestedBy: string;

    @Column({ name: 'requested_by_username', type: 'varchar', length: 60 })
    requestedByUsername: string;

    @Column({ name: 'resolved_by', type: 'uuid', nullable: true })
    resolvedBy: string | null;

    @Column({ name: 'resolved_at', type: 'timestamptz', nullable: true })
    resolvedAt: Date | null;

    @Column({ type: 'text', nullable: true })
    resolution: string | null;
}
