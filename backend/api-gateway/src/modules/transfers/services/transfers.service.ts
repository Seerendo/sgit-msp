import { Injectable } from '@nestjs/common';

import { InventoryPattern } from 'lib/modules/proxy';
import { AuthUser } from 'lib/shared';

import { MsClientService } from '../../common/services/ms-client.service';
import { ReceiveTransferDto, RequestTransferDto, TransferQueryDto } from '../dto/transfers.dto';

@Injectable()
export class TransfersService {
    constructor(private readonly ms: MsClientService) {}

    list(query: TransferQueryDto, user: AuthUser) {
        return this.ms.send(this.ms.inventory, InventoryPattern.TRA_LIST, query, user);
    }
    request(dto: RequestTransferDto, user: AuthUser) {
        return this.ms.send(this.ms.inventory, InventoryPattern.TRA_REQUEST, dto, user);
    }
    receive(transferId: string, dto: ReceiveTransferDto, user: AuthUser) {
        return this.ms.send(this.ms.inventory, InventoryPattern.TRA_RECEIVE, { transferId, notes: dto.notes }, user);
    }
    cancel(transferId: string, user: AuthUser) {
        return this.ms.send(this.ms.inventory, InventoryPattern.TRA_CANCEL, { transferId }, user);
    }
}
