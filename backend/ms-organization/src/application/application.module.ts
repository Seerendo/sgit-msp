import { Module } from '@nestjs/common';

import { InfrastructureModule } from '../infrastructure/infrastructure.module';
import { OrganizationController } from './controllers/organization.controller';
import { ContextConfigService } from './services/context-config.service';
import { OrgSeedService } from './services/org-seed.service';
import { OrgUnitsService } from './services/org-units.service';

@Module({
    imports: [InfrastructureModule],
    controllers: [OrganizationController],
    providers: [OrgUnitsService, ContextConfigService, OrgSeedService],
})
export class ApplicationModule {}
