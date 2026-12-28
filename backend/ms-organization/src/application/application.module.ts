import { Module } from '@nestjs/common';
import { OrganizationController } from './controllers/organization.controller';
import { ContextConfigService } from './services/context-config.service';
import { OrgUnitService } from './services/org-unit.service';

@Module({
    controllers: [OrganizationController],
    providers: [OrgUnitService, ContextConfigService],
})
export class ApplicationModule {}
