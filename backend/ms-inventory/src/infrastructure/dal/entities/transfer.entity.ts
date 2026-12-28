import { Column, Entity } from 'typeorm';
import { TransferStatus } from '../../../domain/constants/inventory-status';
import { ORMAuditedColumns } from './audited-columns.entity';

/** Traslado de equipo de inventory.transfer. */
@Entity({ schema: 'inventory', name: 'transfer', synchronize: false })
export class ORMTransfer extends ORMAuditedColumns {
    @Column({ name: 'equipment_id', type: 'uuid' })
    equipmentId: string;

    @Column({ name: 'equipment_code', type: 'varchar', length: 80 })
    equipmentCode: string;

    @Column({ name: 'origin_unit_id', type: 'uuid' })
    originUnitId: string;

    @Column({ name: 'destination_unit_id', type: 'uuid' })
    destinationUnitId: string;

    @Column({ name: 'status', type: 'enum', enum: TransferStatus, enumName: 'transfer_status' })
    status: TransferStatus;

    @Column({ name: 'transfer_date', type: 'date' })
    transferDate: string;

    @Column({ name: 'reason_id', type: 'uuid' })
    reasonId: string;

    @Column({ name: 'notes', type: 'text', nullable: true })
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
