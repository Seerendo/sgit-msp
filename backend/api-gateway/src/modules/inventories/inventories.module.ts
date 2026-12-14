import { Module } from '@nestjs/common';

import { InventoriesController } from './controllers/inventories.controller';
import { InventoriesService } from './services/inventories.service';

@Module({
    controllers: [InventoriesController],
    providers: [InventoriesService],
})
export class InventoriesModule {}
