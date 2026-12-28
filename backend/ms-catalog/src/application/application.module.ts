import { Module } from '@nestjs/common';
import { CatalogController } from './controllers/catalog.controller';
import { CatalogRequestService } from './services/catalog-request.service';
import { CatalogSeedService } from './services/catalog-seed.service';
import { CatalogService } from './services/catalog.service';

@Module({
    controllers: [CatalogController],
    providers: [CatalogService, CatalogRequestService, CatalogSeedService],
})
export class ApplicationModule {}
