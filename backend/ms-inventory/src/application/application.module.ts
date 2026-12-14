import { Module } from '@nestjs/common';

import { InfrastructureModule } from '../infrastructure/infrastructure.module';
import { InventoryController } from './controllers/inventory.controller';
import { OperationsController } from './controllers/operations.controller';
import { DraftService } from './services/draft.service';
import { ImportService } from './services/import.service';
import { InventoryService } from './services/inventory.service';
import { ProgressService } from './services/progress.service';
import { QueryService } from './services/query.service';
import { ReviewService } from './services/review.service';
import { TransferService } from './services/transfer.service';

@Module({
    imports: [InfrastructureModule],
    controllers: [InventoryController, OperationsController],
    providers: [DraftService, ProgressService, InventoryService, ReviewService, TransferService, ImportService, QueryService],
})
export class ApplicationModule {}
