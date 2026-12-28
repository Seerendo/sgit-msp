import { Inject, Injectable } from '@nestjs/common';
import type { InventoryContext } from '../../domain/constants/inventory-contexts';
import { INVENTORY_REPOSITORY } from '../../domain/interfaces/inventory.repository.interface';
import type { InventoryRepository } from '../../domain/interfaces/inventory.repository.interface';
import { computeProgress, progressCatalogIds } from '../../domain/services/progress';
import type { InventoryProgress } from '../../domain/services/progress';
import { CatalogLookupService } from './catalog-lookup.service';

/** RN-07: avance de una versión sobre los contextos habilitados de la unidad. */
@Injectable()
export class ProgressService {
    constructor(
        @Inject(INVENTORY_REPOSITORY) private readonly inventoryRepository: InventoryRepository,
        private readonly catalogLookup: CatalogLookupService,
    ) {}

    async compute(versionId: string, enabledContexts: InventoryContext[], requestId: string): Promise<InventoryProgress> {
        const content = await this.inventoryRepository.findVersionContent(versionId);
        const names = await this.catalogLookup.itemsByIds(progressCatalogIds(content), requestId);
        return computeProgress(content, enabledContexts, names);
    }
}
