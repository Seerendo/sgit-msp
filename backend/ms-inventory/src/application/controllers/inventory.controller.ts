import { Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';

import { InventoryPattern } from 'lib/modules/proxy';
import { BasePayload, InventoryContext } from 'lib/shared';

import {
    IEquipmentData,
    IEquipmentUpdateData,
    IEvaluationData,
    IGroupedEquipmentData,
    IInternetLinkData,
    ILanData,
} from '../../domain/interfaces/inventory.interface';
import { InventoryService } from '../services/inventory.service';

@Controller()
export class InventoryController {
    constructor(private readonly inventoryService: InventoryService) {}

    @MessagePattern(InventoryPattern.INV_CONTEXTS_DEFINITION)
    contexts() {
        return this.inventoryService.contextsDefinition();
    }

    @MessagePattern(InventoryPattern.INV_DASHBOARD)
    dashboard(@Payload() payload: BasePayload<{ unitId?: string }>) {
        return this.inventoryService.dashboard(payload.user, payload.data?.unitId);
    }

    @MessagePattern(InventoryPattern.INV_SUMMARY)
    summary(@Payload() payload: BasePayload<{ unitId: string }>) {
        return this.inventoryService.summary(payload.data.unitId, payload.user);
    }

    @MessagePattern(InventoryPattern.INV_OPEN_DRAFT)
    openDraft(@Payload() payload: BasePayload<{ unitId: string }>) {
        return this.inventoryService.openDraft(payload.data.unitId, payload.user);
    }

    @MessagePattern(InventoryPattern.INV_EVALUATION_SAVE)
    saveEvaluation(@Payload() payload: BasePayload<IEvaluationData>) {
        return this.inventoryService.saveEvaluation(payload.data, payload.user);
    }

    @MessagePattern(InventoryPattern.INV_EVALUATION_GET)
    evaluation(@Payload() payload: BasePayload<{ unitId: string; context: InventoryContext; version?: string }>) {
        return this.inventoryService.evaluation(payload.data.unitId, payload.data.context, payload.data.version ?? 'draft', payload.user);
    }

    @MessagePattern(InventoryPattern.INV_EQUIPMENT_LIST)
    listEquipment(@Payload() payload: BasePayload<{ unitId: string; context: InventoryContext; version?: string }>) {
        return this.inventoryService.listEquipment(payload.data.unitId, payload.data.context, payload.data.version ?? 'draft', payload.user);
    }

    @MessagePattern(InventoryPattern.INV_EQUIPMENT_CREATE)
    createEquipment(@Payload() payload: BasePayload<IEquipmentData>) {
        return this.inventoryService.createEquipment(payload.data, payload.user);
    }

    @MessagePattern(InventoryPattern.INV_EQUIPMENT_CREATE_GROUPED)
    createGrouped(@Payload() payload: BasePayload<IGroupedEquipmentData>) {
        return this.inventoryService.createGrouped(payload.data, payload.user);
    }

    @MessagePattern(InventoryPattern.INV_EQUIPMENT_UPDATE)
    updateEquipment(@Payload() payload: BasePayload<IEquipmentUpdateData>) {
        return this.inventoryService.updateEquipment(payload.data, payload.user);
    }

    @MessagePattern(InventoryPattern.INV_LAN_SAVE)
    saveLan(@Payload() payload: BasePayload<ILanData>) {
        return this.inventoryService.saveLan(payload.data, payload.user);
    }

    @MessagePattern(InventoryPattern.INV_INTERNET_LINK_SAVE)
    saveLink(@Payload() payload: BasePayload<IInternetLinkData>) {
        return this.inventoryService.saveInternetLink(payload.data, payload.user);
    }

    @MessagePattern(InventoryPattern.INV_SUBMIT)
    submit(@Payload() payload: BasePayload<{ unitId: string; rowVersion: number }>) {
        return this.inventoryService.submit(payload.data.unitId, payload.data.rowVersion, payload.user);
    }

    @MessagePattern(InventoryPattern.INV_VERSIONS)
    versions(@Payload() payload: BasePayload<{ unitId: string }>) {
        return this.inventoryService.versionsList(payload.data.unitId, payload.user);
    }

    @MessagePattern(InventoryPattern.INV_VERSION_DETAIL)
    versionDetail(@Payload() payload: BasePayload<{ versionId: string }>) {
        return this.inventoryService.versionDetail(payload.data.versionId, payload.user);
    }

    @MessagePattern(InventoryPattern.INV_VERSION_COMPARE)
    compareVersions(@Payload() payload: BasePayload<{ fromVersionId: string; toVersionId: string }>) {
        return this.inventoryService.compareVersions(payload.data.fromVersionId, payload.data.toVersionId, payload.user);
    }
}
