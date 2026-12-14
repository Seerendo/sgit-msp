import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { CATALOG_SEEDS } from 'lib/shared';

import { normalizeName } from '../../domain/models/normalize';
import { CatalogItemORM, CatalogORM } from '../../infrastructure/dbal/entities';

/** Siembra catálogos con los valores definidos en las fichas del PDF (idempotente). */
@Injectable()
export class CatalogSeedService implements OnApplicationBootstrap {
    private readonly logger = new Logger(CatalogSeedService.name);

    constructor(
        @InjectRepository(CatalogORM) private readonly catalogs: Repository<CatalogORM>,
        @InjectRepository(CatalogItemORM) private readonly items: Repository<CatalogItemORM>,
    ) {}

    async onApplicationBootstrap() {
        for (const seed of CATALOG_SEEDS) {
            let catalog = await this.catalogs.findOneBy({ code: seed.code });
            if (!catalog) {
                catalog = await this.catalogs.save(
                    this.catalogs.create({ code: seed.code, name: seed.name, kind: seed.kind, parentCatalogCode: seed.parentCatalog ?? null }),
                );
                this.logger.log(`Catálogo ${seed.code} creado`);
            }
            for (const [index, name] of seed.items.entries()) {
                const normalizedName = normalizeName(name);
                if (await this.items.existsBy({ catalogId: catalog.id, normalizedName })) continue;
                await this.items.save(this.items.create({ catalogId: catalog.id, name, normalizedName, sort: index }));
            }
        }
    }
}
