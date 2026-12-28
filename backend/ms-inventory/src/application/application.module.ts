import { Module } from '@nestjs/common';
import { InventoryController } from './controllers/inventory.controller';
import { OperationsController } from './controllers/operations.controller';
import { CatalogLookupService } from './services/catalog-lookup.service';
import { DraftService } from './services/draft.service';
import { ImportService } from './services/import.service';
import { InventoryService } from './services/inventory.service';
import { ProgressService } from './services/progress.service';
import { QueryService } from './services/query.service';
import { ReviewService } from './services/review.service';
import { TransferService } from './services/transfer.service';
import { VersionService } from './services/version.service';

@Module({
    controllers: [InventoryController, OperationsController],
    providers: [
        CatalogLookupService,
        DraftService,
        ProgressService,
        InventoryService,
        VersionService,
        ReviewService,
        TransferService,
        ImportService,
        QueryService,
    ],
})
export class ApplicationModule {}
