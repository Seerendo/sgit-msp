import { Injectable } from '@nestjs/common';

import { OrganizationPattern } from 'lib/modules/proxy';
import { AuthUser } from 'lib/shared';

import { MsClientService } from '../../common/services/ms-client.service';
import { CreateUnitDto, SetContextConfigDto, UnitQueryDto, UpdateUnitDto } from '../dto/units.dto';

@Injectable()
export class UnitsService {
    constructor(private readonly ms: MsClientService) {}

    search(query: UnitQueryDto, user: AuthUser) {
        return this.ms.send(this.ms.organization, OrganizationPattern.ORG_UNITS_SEARCH, query, user);
    }
    find(id: string, user: AuthUser) {
        return this.ms.send(this.ms.organization, OrganizationPattern.ORG_UNIT_FIND, { id }, user);
    }
    children(parentId: string | null, user: AuthUser) {
        return this.ms.send(this.ms.organization, OrganizationPattern.ORG_UNIT_CHILDREN, { parentId }, user);
    }
    create(dto: CreateUnitDto, user: AuthUser) {
        return this.ms.send(this.ms.organization, OrganizationPattern.ORG_UNIT_CREATE, dto, user);
    }
    update(id: string, dto: UpdateUnitDto, user: AuthUser) {
        return this.ms.send(this.ms.organization, OrganizationPattern.ORG_UNIT_UPDATE, { id, changes: dto }, user);
    }
    contextConfig(user: AuthUser) {
        return this.ms.send(this.ms.organization, OrganizationPattern.ORG_CONTEXT_CONFIG_LIST, {}, user);
    }
    setContextConfig(dto: SetContextConfigDto, user: AuthUser) {
        return this.ms.send(this.ms.organization, OrganizationPattern.ORG_CONTEXT_CONFIG_SET, dto, user);
    }
    contextsForUnit(unitId: string, user: AuthUser) {
        return this.ms.send(this.ms.organization, OrganizationPattern.ORG_CONTEXTS_FOR_UNIT, { unitId }, user);
    }
}
