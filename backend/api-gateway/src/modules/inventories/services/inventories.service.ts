import { Injectable } from '@nestjs/common';

import { InventoryPattern } from 'lib/modules/proxy';
import { AuthUser, InventoryContext } from 'lib/shared';

import { MsClientService } from '../../common/services/ms-client.service';
import {
    CreateEquipmentDto,
    CreateGroupedEquipmentDto,
    SaveEvaluationDto,
    SaveInternetLinkDto,
    SaveLanDto,
    UpdateEquipmentDto,
} from '../dto/inventories.dto';

@Injectable()
export class InventoriesService {
    constructor(private readonly ms: MsClientService) {}

    private send(pattern: InventoryPattern, data: any, user: AuthUser) {
        return this.ms.send(this.ms.inventory, pattern, data, user);
    }

    contexts(user: AuthUser) {
        return this.send(InventoryPattern.INV_CONTEXTS_DEFINITION, {}, user);
    }
    dashboard(unitId: string | undefined, user: AuthUser) {
        return this.send(InventoryPattern.INV_DASHBOARD, { unitId }, user);
    }
    summary(unitId: string, user: AuthUser) {
        return this.send(InventoryPattern.INV_SUMMARY, { unitId }, user);
    }
    openDraft(unitId: string, user: AuthUser) {
        return this.send(InventoryPattern.INV_OPEN_DRAFT, { unitId }, user);
    }
    evaluation(unitId: string, context: InventoryContext, version: string, user: AuthUser) {
        return this.send(InventoryPattern.INV_EVALUATION_GET, { unitId, context, version }, user);
    }
    saveEvaluation(unitId: string, context: InventoryContext, dto: SaveEvaluationDto, user: AuthUser) {
        return this.send(InventoryPattern.INV_EVALUATION_SAVE, { unitId, context, ...dto }, user);
    }
    items(unitId: string, context: InventoryContext, version: string, user: AuthUser) {
        return this.send(InventoryPattern.INV_EQUIPMENT_LIST, { unitId, context, version }, user);
    }
    createEquipment(unitId: string, dto: CreateEquipmentDto, user: AuthUser) {
        return this.send(InventoryPattern.INV_EQUIPMENT_CREATE, { unitId, ...dto }, user);
    }
    createGrouped(unitId: string, dto: CreateGroupedEquipmentDto, user: AuthUser) {
        return this.send(InventoryPattern.INV_EQUIPMENT_CREATE_GROUPED, { unitId, ...dto }, user);
    }
    updateEquipment(unitId: string, recordId: string, dto: UpdateEquipmentDto, user: AuthUser) {
        return this.send(InventoryPattern.INV_EQUIPMENT_UPDATE, { unitId, recordId, ...dto }, user);
    }
    searchEquipment(unitId: string, code: string, user: AuthUser) {
        return this.send(InventoryPattern.INV_EQUIPMENT_SEARCH, { unitId, code }, user);
    }
    saveLan(unitId: string, dto: SaveLanDto, user: AuthUser) {
        return this.send(InventoryPattern.INV_LAN_SAVE, { unitId, ...dto }, user);
    }
    saveLink(unitId: string, linkId: string | undefined, dto: SaveInternetLinkDto, user: AuthUser) {
        return this.send(InventoryPattern.INV_INTERNET_LINK_SAVE, { unitId, linkId, ...dto }, user);
    }
    submit(unitId: string, rowVersion: number, user: AuthUser) {
        return this.send(InventoryPattern.INV_SUBMIT, { unitId, rowVersion }, user);
    }
    versions(unitId: string, user: AuthUser) {
        return this.send(InventoryPattern.INV_VERSIONS, { unitId }, user);
    }
    versionDetail(versionId: string, user: AuthUser) {
        return this.send(InventoryPattern.INV_VERSION_DETAIL, { versionId }, user);
    }
    compareVersions(fromVersionId: string, toVersionId: string, user: AuthUser) {
        return this.send(InventoryPattern.INV_VERSION_COMPARE, { fromVersionId, toVersionId }, user);
    }
}
