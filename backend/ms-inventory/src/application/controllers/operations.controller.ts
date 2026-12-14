import { Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';

import { InventoryPattern } from 'lib/modules/proxy';
import { BasePayload, InventoryContext, TransferStatus } from 'lib/shared';

import { IQuerySearch, IReviewReturnData, ITransferRequestData } from '../../domain/interfaces/inventory.interface';
import { ImportService } from '../services/import.service';
import { QueryService } from '../services/query.service';
import { ReviewService } from '../services/review.service';
import { TransferService } from '../services/transfer.service';

/** Revisión, traslados, carga masiva y consultas. */
@Controller()
export class OperationsController {
    constructor(
        private readonly reviewService: ReviewService,
        private readonly transferService: TransferService,
        private readonly importService: ImportService,
        private readonly queryService: QueryService,
    ) {}

    @MessagePattern(InventoryPattern.REV_PENDING_LIST)
    pending(@Payload() payload: BasePayload<{ page?: number; size?: number; unitId?: string }>) {
        return this.reviewService.pending(payload.data ?? {}, payload.user);
    }

    @MessagePattern(InventoryPattern.REV_APPROVE)
    approve(@Payload() payload: BasePayload<{ versionId: string }>) {
        return this.reviewService.approve(payload.data.versionId, payload.user);
    }

    @MessagePattern(InventoryPattern.REV_RETURN)
    return(@Payload() payload: BasePayload<IReviewReturnData>) {
        return this.reviewService.return(payload.data, payload.user);
    }

    @MessagePattern(InventoryPattern.TRA_REQUEST)
    requestTransfer(@Payload() payload: BasePayload<ITransferRequestData>) {
        return this.transferService.request(payload.data, payload.user);
    }

    @MessagePattern(InventoryPattern.TRA_RECEIVE)
    receiveTransfer(@Payload() payload: BasePayload<{ transferId: string; notes?: string }>) {
        return this.transferService.receive(payload.data.transferId, payload.data.notes, payload.user);
    }

    @MessagePattern(InventoryPattern.TRA_CANCEL)
    cancelTransfer(@Payload() payload: BasePayload<{ transferId: string }>) {
        return this.transferService.cancel(payload.data.transferId, payload.user);
    }

    @MessagePattern(InventoryPattern.TRA_LIST)
    listTransfers(@Payload() payload: BasePayload<{ status?: TransferStatus; direction?: 'in' | 'out'; page?: number; size?: number }>) {
        return this.transferService.list(payload.data ?? {}, payload.user);
    }

    @MessagePattern(InventoryPattern.INV_EQUIPMENT_SEARCH)
    searchEquipment(@Payload() payload: BasePayload<{ unitId: string; code: string }>) {
        return this.transferService.searchEquipment(payload.data, payload.user);
    }

    @MessagePattern(InventoryPattern.IMP_TEMPLATE)
    template(@Payload() payload: BasePayload<{ context: InventoryContext }>) {
        return this.importService.template(payload.data.context);
    }

    @MessagePattern(InventoryPattern.IMP_VALIDATE)
    validateImport(@Payload() payload: BasePayload<{ unitId: string; context: InventoryContext; fileName: string; contentBase64: string }>) {
        return this.importService.validate(payload.data, payload.user);
    }

    @MessagePattern(InventoryPattern.IMP_CONFIRM)
    confirmImport(@Payload() payload: BasePayload<{ batchId: string; rowVersion: number }>) {
        return this.importService.confirm(payload.data.batchId, payload.data.rowVersion, payload.user);
    }

    @MessagePattern(InventoryPattern.CON_SEARCH)
    search(@Payload() payload: BasePayload<IQuerySearch>) {
        return this.queryService.search(payload.data ?? {}, payload.user);
    }

    @MessagePattern(InventoryPattern.REP_EXPORT)
    export(@Payload() payload: BasePayload<IQuerySearch & { includeSensitive?: boolean }>) {
        return this.queryService.export(payload.data ?? {}, payload.user);
    }
}
