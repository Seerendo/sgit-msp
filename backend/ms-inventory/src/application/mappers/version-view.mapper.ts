import type { InventoryVersionStatus } from '../../domain/constants/inventory-status';
import type { InventoryVersion } from '../../domain/interfaces/inventory.interface';

export interface VersionView {
    id: string;
    unitId: string;
    number: number;
    status: InventoryVersionStatus;
    progress: number;
    rowVersion: number;
    basedOnVersionId: string | null;
    createdAt: string;
    updatedAt: string;
    createdByUsername: string;
    submittedAt: string | null;
    submittedByUsername: string | null;
    reviewedAt: string | null;
    reviewedByUsername: string | null;
}

// Vista pública de una versión: sin ids internos de los actores
export const toVersionView = (version: InventoryVersion): VersionView => ({
    id: version.id,
    unitId: version.unitId,
    number: version.number,
    status: version.status,
    progress: version.progress,
    rowVersion: version.rowVersion,
    basedOnVersionId: version.basedOnVersionId,
    createdAt: version.createdAt,
    updatedAt: version.updatedAt,
    createdByUsername: version.createdByUsername,
    submittedAt: version.submittedAt,
    submittedByUsername: version.submittedByUsername,
    reviewedAt: version.reviewedAt,
    reviewedByUsername: version.reviewedByUsername,
});
