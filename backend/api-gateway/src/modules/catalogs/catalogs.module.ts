import { Module } from '@nestjs/common';

import { CatalogsController } from './controllers/catalogs.controller';
import { CatalogsService } from './services/catalogs.service';

@Module({
    controllers: [CatalogsController],
    providers: [CatalogsService],
})
export class CatalogsModule {}
