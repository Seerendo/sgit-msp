import { Controller } from '@nestjs/common';
import { MessagePattern, Payload, Transport } from '@nestjs/microservices';
import type { ContextDefinition } from '../../domain/constants/inventory-contexts';
import type { AuthUser } from 'lib/dto/auth-user.interface';
import { rpcValidationPipe } from 'lib/validation/rpc-validation.pipe';
import { UnitDto, VersionIdDto } from '../dtos/common.dto';
import {
    CreateEquipmentDto,
    CreateGroupedEquipmentDto,
    CreateSubmissionDto,
    DashboardDto,
    UpdateEquipmentDto,
    UpdateEvaluationDto,
    UpdateInternetLinkDto,
    UpdateLanDto,
    VersionDiffDto,
    VersionedContextDto,
} from '../dtos/inventory.dto';
import type { VersionView } from '../mappers/version-view.mapper';
import { InventoryService } from '../services/inventory.service';
import type { EquipmentListView, EvaluationView, InventorySummary, PersistedEquipment } from '../services/inventory.service';
import { VersionService } from '../services/version.service';
import type { Dashboard, VersionComparison, VersionDetail, VersionListItem } from '../services/version.service';

/** Registro del inventario por unidad, historial de versiones e indicadores. */
@Controller()
export class InventoryController {
    constructor(
        private readonly inventoryService: InventoryService,
        private readonly versionService: VersionService,
    ) {}

    @MessagePattern('LIST_CONTEXT_DEFINITIONS', Transport.TCP)
    listContextDefinitions(): ContextDefinition[] {
        return this.inventoryService.contextsDefinition();
    }

    @MessagePattern('SUMMARIZE_DASHBOARD', Transport.TCP)
    async dashboard(
        @Payload('body', rpcValidationPipe) body: DashboardDto,
        @Payload('requestId') requestId: string,
        @Payload('user') user: AuthUser,
    ): Promise<Dashboard> {
        return this.versionService.dashboard(body.unitId, { requestId, user });
    }

    @MessagePattern('SUMMARIZE_INVENTORY', Transport.TCP)
    async summary(
        @Payload('body', rpcValidationPipe) body: UnitDto,
        @Payload('requestId') requestId: string,
        @Payload('user') user: AuthUser,
    ): Promise<InventorySummary> {
        return this.inventoryService.summary(body.unitId, { requestId, user });
    }

    @MessagePattern('CREATE_DRAFT', Transport.TCP)
    async openDraft(
        @Payload('body', rpcValidationPipe) body: UnitDto,
        @Payload('requestId') requestId: string,
        @Payload('user') user: AuthUser,
    ): Promise<VersionView> {
        return this.inventoryService.openDraft(body.unitId, { requestId, user });
    }

    @MessagePattern('UPDATE_EVALUATION', Transport.TCP)
    async saveEvaluation(
        @Payload('body', rpcValidationPipe) body: UpdateEvaluationDto,
        @Payload('requestId') requestId: string,
        @Payload('user') user: AuthUser,
    ): Promise<{ rowVersion: number }> {
        return this.inventoryService.saveEvaluation(body, { requestId, user });
    }

    @MessagePattern('GET_EVALUATION', Transport.TCP)
    async evaluation(
        @Payload('body', rpcValidationPipe) body: VersionedContextDto,
        @Payload('requestId') requestId: string,
        @Payload('user') user: AuthUser,
    ): Promise<EvaluationView> {
        return this.inventoryService.evaluation(body, { requestId, user });
    }

    @MessagePattern('LIST_EQUIPMENT', Transport.TCP)
    async listEquipment(
        @Payload('body', rpcValidationPipe) body: VersionedContextDto,
        @Payload('requestId') requestId: string,
        @Payload('user') user: AuthUser,
    ): Promise<EquipmentListView> {
        return this.inventoryService.listEquipment(body, { requestId, user });
    }

    @MessagePattern('CREATE_EQUIPMENT', Transport.TCP)
    async createEquipment(
        @Payload('body', rpcValidationPipe) body: CreateEquipmentDto,
        @Payload('requestId') requestId: string,
        @Payload('user') user: AuthUser,
    ): Promise<PersistedEquipment> {
        return this.inventoryService.createEquipment(body, { requestId, user });
    }

    @MessagePattern('CREATE_GROUPED_EQUIPMENT', Transport.TCP)
    async createGrouped(
        @Payload('body', rpcValidationPipe) body: CreateGroupedEquipmentDto,
        @Payload('requestId') requestId: string,
        @Payload('user') user: AuthUser,
    ): Promise<PersistedEquipment> {
        return this.inventoryService.createGrouped(body, { requestId, user });
    }

    @MessagePattern('UPDATE_EQUIPMENT', Transport.TCP)
    async updateEquipment(
        @Payload('body', rpcValidationPipe) body: UpdateEquipmentDto,
        @Payload('requestId') requestId: string,
        @Payload('user') user: AuthUser,
    ): Promise<{ rowVersion: number }> {
        return this.inventoryService.updateEquipment(body, { requestId, user });
    }

    @MessagePattern('UPDATE_LAN', Transport.TCP)
    async saveLan(
        @Payload('body', rpcValidationPipe) body: UpdateLanDto,
        @Payload('requestId') requestId: string,
        @Payload('user') user: AuthUser,
    ): Promise<{ rowVersion: number }> {
        return this.inventoryService.saveLan(body, { requestId, user });
    }

    @MessagePattern('UPDATE_INTERNET_LINKS', Transport.TCP)
    async saveInternetLink(
        @Payload('body', rpcValidationPipe) body: UpdateInternetLinkDto,
        @Payload('requestId') requestId: string,
        @Payload('user') user: AuthUser,
    ): Promise<{ id: string; rowVersion: number }> {
        return this.inventoryService.saveInternetLink(body, { requestId, user });
    }

    @MessagePattern('CREATE_SUBMISSION', Transport.TCP)
    async submit(
        @Payload('body', rpcValidationPipe) body: CreateSubmissionDto,
        @Payload('requestId') requestId: string,
        @Payload('user') user: AuthUser,
    ): Promise<VersionView> {
        return this.inventoryService.submit(body, { requestId, user });
    }

    @MessagePattern('LIST_VERSIONS', Transport.TCP)
    async versions(
        @Payload('body', rpcValidationPipe) body: UnitDto,
        @Payload('requestId') requestId: string,
        @Payload('user') user: AuthUser,
    ): Promise<VersionListItem[]> {
        return this.versionService.list(body.unitId, { requestId, user });
    }

    @MessagePattern('GET_VERSION', Transport.TCP)
    async versionDetail(
        @Payload('body', rpcValidationPipe) body: VersionIdDto,
        @Payload('requestId') requestId: string,
        @Payload('user') user: AuthUser,
    ): Promise<VersionDetail> {
        return this.versionService.detail(body.versionId, { requestId, user });
    }

    @MessagePattern('GET_VERSION_DIFF', Transport.TCP)
    async compareVersions(
        @Payload('body', rpcValidationPipe) body: VersionDiffDto,
        @Payload('requestId') requestId: string,
        @Payload('user') user: AuthUser,
    ): Promise<VersionComparison> {
        return this.versionService.compare(body.fromVersionId, body.toVersionId, { requestId, user });
    }
}
