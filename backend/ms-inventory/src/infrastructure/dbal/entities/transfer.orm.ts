import { Column, Entity, Index } from 'typeorm';

import { AuditedEntity } from 'lib/shared/base-class';
import { TransferStatus } from 'lib/shared/constants';

/** Traslado de equipo entre unidades (TRA-01/TRA-02). Sustituye a la eliminación. */
@Entity({ schema: 'inventory', name: 'transfer' })
export class TransferORM extends AuditedEntity {
    @Index()
    @Column({ name: 'equipment_id', type: 'uuid' })
    equipmentId: string;

    @Column({ name: 'equipment_code', type: 'varchar', length: 80 })
    equipmentCode: string;

    @Index()
    @Column({ name: 'origin_unit_id', type: 'uuid' })
    originUnitId: string;

    @Index()
    @Column({ name: 'destination_unit_id', type: 'uuid' })
    destinationUnitId: string;

    @Index()
    @Column({ type: 'enum', enum: TransferStatus, enumName: 'transfer_status', default: TransferStatus.SOLICITADO })
    status: TransferStatus;

    @Column({ name: 'transfer_date', type: 'date' })
    transferDate: string;

    @Column({ name: 'reason_id', type: 'uuid' })
    reasonId: string;

    @Column({ type: 'text', nullable: true })
    notes: string | null;

    @Column({ name: 'requested_by', type: 'uuid' })
    requestedBy: string;

    @Column({ name: 'requested_by_username', type: 'varchar', length: 60 })
    requestedByUsername: string;

    @Column({ name: 'received_by', type: 'uuid', nullable: true })
    receivedBy: string | null;

    @Column({ name: 'received_by_username', type: 'varchar', length: 60, nullable: true })
    receivedByUsername: string | null;

    @Column({ name: 'received_at', type: 'timestamptz', nullable: true })
    receivedAt: Date | null;

    @Column({ name: 'reception_notes', type: 'text', nullable: true })
    receptionNotes: string | null;
}
