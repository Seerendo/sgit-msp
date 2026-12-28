import { Inject, Injectable, Logger } from '@nestjs/common';
import type { OnApplicationBootstrap } from '@nestjs/common';
import { CATALOG_SEEDS } from '../../domain/constants/catalog-seeds';
import { CATALOG_REPOSITORY } from '../../domain/interfaces/catalog.repository.interface';
import type { CatalogRepository } from '../../domain/interfaces/catalog.repository.interface';
import { normalizeName } from '../../domain/services/catalog-names';

/** Siembra los catálogos con los valores de las fichas del PDF al arrancar. Idempotente: no duplica ni modifica. */
@Injectable()
export class CatalogSeedService implements OnApplicationBootstrap {
    readonly #logger = new Logger(CatalogSeedService.name);

    constructor(@Inject(CATALOG_REPOSITORY) private readonly catalogRepository: CatalogRepository) {}

    async onApplicationBootstrap(): Promise<void> {
        for (const seed of CATALOG_SEEDS) {
            let catalog = await this.catalogRepository.findCatalogByCode(seed.code);
            if (!catalog) {
                catalog = await this.catalogRepository.saveCatalog({
                    code: seed.code,
                    name: seed.name,
                    kind: seed.kind,
                    parentCatalogCode: seed.parentCatalog ?? null,
                });
                this.#logger.log(`Catálogo ${seed.code} creado`);
            }
            for (const [index, name] of seed.items.entries()) {
                const normalizedName = normalizeName(name);
                if (await this.catalogRepository.existsItem(catalog.id, normalizedName, null)) continue;
                await this.catalogRepository.saveItem({
                    catalogId: catalog.id,
                    name,
                    normalizedName,
                    parentItemId: null,
                    active: true,
                    sort: index,
                    createdBy: null,
                });
            }
        }
    }
}
