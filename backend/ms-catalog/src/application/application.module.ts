import { Module } from '@nestjs/common';

import { InfrastructureModule } from '../infrastructure/infrastructure.module';
import { CatalogController } from './controllers/catalog.controller';
import { CatalogSeedService } from './services/catalog-seed.service';
import { CatalogService } from './services/catalog.service';

@Module({
    imports: [InfrastructureModule],
    controllers: [CatalogController],
    providers: [CatalogService, CatalogSeedService],
})
export class ApplicationModule {}
