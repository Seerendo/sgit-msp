import { Controller } from '@nestjs/common';
import { MessagePattern, Payload, Transport } from '@nestjs/microservices';
import type { InventoryContext } from '../../domain/constants/inventory-contexts';
import type { Page } from '../../domain/interfaces/org-unit.interface';
import type { ContextMatrixRow } from '../../domain/services/context-matrix';
import type { AuthUser } from 'lib/dto/auth-user.interface';
import { rpcValidationPipe } from 'lib/validation/rpc-validation.pipe';
import { UpdateContextConfigDto } from '../dtos/context-config.dto';
import { CreateUnitDto, SearchUnitsDto, UnitChildrenDto, UnitIdDto, UnitsByIdsDto, UnitTerritoryDto, UpdateUnitDto } from '../dtos/org-unit.dto';
import type { OrgUnitDetailView, OrgUnitView } from '../interfaces/org-unit-view.interface';
import { ContextConfigService } from '../services/context-config.service';
import { OrgUnitService } from '../services/org-unit.service';

@Controller()
export class OrganizationController {
    constructor(
        private readonly orgUnitService: OrgUnitService,
        private readonly contextConfigService: ContextConfigService,
    ) {}

    @MessagePattern('SEARCH_UNITS', Transport.TCP)
    async search(
        @Payload('body', rpcValidationPipe) body: SearchUnitsDto,
        @Payload('requestId') requestId: string,
        @Payload('user') user: AuthUser,
    ): Promise<Page<OrgUnitView>> {
        return this.orgUnitService.search(body, { requestId, user });
    }

    @MessagePattern('GET_UNIT', Transport.TCP)
    async find(
        @Payload('body', rpcValidationPipe) body: UnitIdDto,
        @Payload('requestId') requestId: string,
        @Payload('user') user: AuthUser,
    ): Promise<OrgUnitDetailView> {
        return this.orgUnitService.find(body.id, { requestId, user });
    }

    @MessagePattern('LIST_UNIT_CHILDREN', Transport.TCP)
    async children(@Payload('body', rpcValidationPipe) body: UnitChildrenDto): Promise<OrgUnitView[]> {
        return this.orgUnitService.children(body.parentId);
    }

    @MessagePattern('LIST_UNITS_BY_IDS', Transport.TCP)
    async byIds(@Payload('body', rpcValidationPipe) body: UnitsByIdsDto): Promise<OrgUnitView[]> {
        return this.orgUnitService.byIds(body.ids);
    }

    @MessagePattern('LIST_UNIT_DESCENDANT_IDS', Transport.TCP)
    async descendantIds(@Payload('body', rpcValidationPipe) body: UnitTerritoryDto): Promise<string[]> {
        return this.orgUnitService.descendantIds(body.unitId);
    }

    @MessagePattern('CREATE_UNIT', Transport.TCP)
    async create(
        @Payload('body', rpcValidationPipe) body: CreateUnitDto,
        @Payload('requestId') requestId: string,
        @Payload('user') user: AuthUser,
    ): Promise<OrgUnitDetailView> {
        return this.orgUnitService.create(body, { requestId, user });
    }

    @MessagePattern('UPDATE_UNIT', Transport.TCP)
    async update(
        @Payload('body', rpcValidationPipe) body: UpdateUnitDto,
        @Payload('requestId') requestId: string,
        @Payload('user') user: AuthUser,
    ): Promise<OrgUnitDetailView> {
        return this.orgUnitService.update(body, { requestId, user });
    }

    @MessagePattern('LIST_CONTEXT_CONFIGS', Transport.TCP)
    async listContextConfigs(): Promise<ContextMatrixRow[]> {
        return this.contextConfigService.list();
    }

    @MessagePattern('UPDATE_CONTEXT_CONFIG', Transport.TCP)
    async updateContextConfig(
        @Payload('body', rpcValidationPipe) body: UpdateContextConfigDto,
        @Payload('requestId') requestId: string,
        @Payload('user') user: AuthUser,
    ): Promise<ContextMatrixRow[]> {
        return this.contextConfigService.update(body, { requestId, user });
    }

    @MessagePattern('LIST_UNIT_CONTEXTS', Transport.TCP)
    async contextsForUnit(@Payload('body', rpcValidationPipe) body: UnitTerritoryDto): Promise<InventoryContext[]> {
        return this.contextConfigService.contextsForUnit(body.unitId);
    }
}
