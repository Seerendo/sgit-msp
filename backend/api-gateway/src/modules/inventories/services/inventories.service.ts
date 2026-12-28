import { Injectable } from '@nestjs/common';

import type { RequestContext } from 'lib/context/request-context';
import { InventoryContext } from 'lib/shared/constants/inventory-contexts';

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

    private send(pattern: string, data: object, requestContext: RequestContext) {
        return this.ms.send('INVENTORY', pattern, data, requestContext);
    }

    contexts(requestContext: RequestContext) {
        return this.send('LIST_CONTEXT_DEFINITIONS', {}, requestContext);
    }
    dashboard(unitId: string | undefined, requestContext: RequestContext) {
        return this.send('SUMMARIZE_DASHBOARD', { unitId }, requestContext);
    }
    summary(unitId: string, requestContext: RequestContext) {
        return this.send('SUMMARIZE_INVENTORY', { unitId }, requestContext);
    }
    openDraft(unitId: string, requestContext: RequestContext) {
        return this.send('CREATE_DRAFT', { unitId }, requestContext);
    }
    evaluation(unitId: string, context: InventoryContext, version: string, requestContext: RequestContext) {
        return this.send('GET_EVALUATION', { unitId, context, version }, requestContext);
    }
    saveEvaluation(unitId: string, context: InventoryContext, dto: SaveEvaluationDto, requestContext: RequestContext) {
        return this.send('UPDATE_EVALUATION', { unitId, context, ...dto }, requestContext);
    }
    items(unitId: string, context: InventoryContext, version: string, requestContext: RequestContext) {
        return this.send('LIST_EQUIPMENT', { unitId, context, version }, requestContext);
    }
    createEquipment(unitId: string, dto: CreateEquipmentDto, requestContext: RequestContext) {
        return this.send('CREATE_EQUIPMENT', { unitId, ...dto }, requestContext);
    }
    createGrouped(unitId: string, dto: CreateGroupedEquipmentDto, requestContext: RequestContext) {
        return this.send('CREATE_GROUPED_EQUIPMENT', { unitId, ...dto }, requestContext);
    }
    updateEquipment(unitId: string, recordId: string, dto: UpdateEquipmentDto, requestContext: RequestContext) {
        return this.send('UPDATE_EQUIPMENT', { unitId, recordId, ...dto }, requestContext);
    }
    searchEquipment(unitId: string, code: string, requestContext: RequestContext) {
        return this.send('SEARCH_EQUIPMENT', { unitId, code }, requestContext);
    }
    saveLan(unitId: string, dto: SaveLanDto, requestContext: RequestContext) {
        return this.send('UPDATE_LAN', { unitId, ...dto }, requestContext);
    }
    saveLink(unitId: string, linkId: string | undefined, dto: SaveInternetLinkDto, requestContext: RequestContext) {
        return this.send('UPDATE_INTERNET_LINKS', { unitId, linkId, ...dto }, requestContext);
    }
    submit(unitId: string, rowVersion: number, requestContext: RequestContext) {
        return this.send('CREATE_SUBMISSION', { unitId, rowVersion }, requestContext);
    }
    versions(unitId: string, requestContext: RequestContext) {
        return this.send('LIST_VERSIONS', { unitId }, requestContext);
    }
    versionDetail(versionId: string, requestContext: RequestContext) {
        return this.send('GET_VERSION', { versionId }, requestContext);
    }
    compareVersions(fromVersionId: string, toVersionId: string, requestContext: RequestContext) {
        return this.send('GET_VERSION_DIFF', { fromVersionId, toVersionId }, requestContext);
    }
}
