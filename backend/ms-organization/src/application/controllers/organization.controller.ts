import { Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';

import { OrganizationPattern } from 'lib/modules/proxy';
import { BasePayload } from 'lib/shared';

import { IContextConfigData, IUnitData, IUnitSearch } from '../../domain/interfaces/organization.interface';
import { ContextConfigService } from '../services/context-config.service';
import { OrgUnitsService } from '../services/org-units.service';

@Controller()
export class OrganizationController {
    constructor(
        private readonly unitsService: OrgUnitsService,
        private readonly contextConfigService: ContextConfigService,
    ) {}

    @MessagePattern(OrganizationPattern.ORG_UNITS_SEARCH)
    search(@Payload() payload: BasePayload<IUnitSearch>) {
        return this.unitsService.search(payload.data ?? {}, payload.user);
    }

    @MessagePattern(OrganizationPattern.ORG_UNIT_FIND)
    find(@Payload() payload: BasePayload<{ id: string }>) {
        return this.unitsService.find(payload.data.id, payload.user);
    }

    @MessagePattern(OrganizationPattern.ORG_UNIT_CHILDREN)
    children(@Payload() payload: BasePayload<{ parentId: string | null }>) {
        return this.unitsService.children(payload.data.parentId);
    }

    @MessagePattern(OrganizationPattern.ORG_UNITS_BY_IDS)
    byIds(@Payload() payload: BasePayload<{ ids: string[] }>) {
        return this.unitsService.byIds(payload.data.ids);
    }

    @MessagePattern(OrganizationPattern.ORG_UNIT_DESCENDANT_IDS)
    descendantIds(@Payload() payload: BasePayload<{ unitId: string }>) {
        return this.unitsService.descendantIds(payload.data.unitId);
    }

    @MessagePattern(OrganizationPattern.ORG_UNIT_CREATE)
    create(@Payload() payload: BasePayload<IUnitData>) {
        return this.unitsService.create(payload.data, payload.user);
    }

    @MessagePattern(OrganizationPattern.ORG_UNIT_UPDATE)
    update(@Payload() payload: BasePayload<{ id: string; changes: Partial<IUnitData> }>) {
        return this.unitsService.update(payload.data.id, payload.data.changes, payload.user);
    }

    @MessagePattern(OrganizationPattern.ORG_CONTEXT_CONFIG_LIST)
    contextConfigList() {
        return this.contextConfigService.list();
    }

    @MessagePattern(OrganizationPattern.ORG_CONTEXT_CONFIG_SET)
    contextConfigSet(@Payload() payload: BasePayload<IContextConfigData>) {
        return this.contextConfigService.set(payload.data, payload.user);
    }

    @MessagePattern(OrganizationPattern.ORG_CONTEXTS_FOR_UNIT)
    contextsForUnit(@Payload() payload: BasePayload<{ unitId: string }>) {
        return this.contextConfigService.contextsForUnit(payload.data.unitId);
    }
}
