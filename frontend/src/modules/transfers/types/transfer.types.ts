import type { OrgUnit } from '@/modules/organizational-units';
import type { TransferStatus } from '@/shared/domain/labels';

export interface Transfer {
  id: string;
  equipmentId: string;
  equipmentCode: string;
  originUnitId: string;
  destinationUnitId: string;
  status: TransferStatus;
  transferDate: string;
  reasonId: string;
  reason?: string;
  notes: string | null;
  requestedByUsername: string;
  receivedByUsername: string | null;
  receivedAt: string | null;
  receptionNotes: string | null;
  createdAt: string;
  originUnit: OrgUnit | null;
  destinationUnit: OrgUnit | null;
}
