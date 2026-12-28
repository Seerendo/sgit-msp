import { Injectable } from '@nestjs/common';

import type { RequestContext } from 'lib/context/request-context';

import { MsClientService } from '../../common/services/ms-client.service';
import { ReceiveTransferDto, RequestTransferDto, TransferQueryDto } from '../dto/transfers.dto';

@Injectable()
export class TransfersService {
    constructor(private readonly ms: MsClientService) {}

    list(query: TransferQueryDto, requestContext: RequestContext) {
        // El listado no filtra por texto: search (de PaginationDto) no se envía al microservicio
        const { search: _search, ...filters } = query;
        return this.ms.send('INVENTORY', 'LIST_TRANSFERS', filters, requestContext);
    }
    request(dto: RequestTransferDto, requestContext: RequestContext) {
        return this.ms.send('INVENTORY', 'CREATE_TRANSFER', dto, requestContext);
    }
    receive(transferId: string, dto: ReceiveTransferDto, requestContext: RequestContext) {
        return this.ms.send('INVENTORY', 'CREATE_TRANSFER_RECEIPT', { transferId, notes: dto.notes }, requestContext);
    }
    cancel(transferId: string, requestContext: RequestContext) {
        return this.ms.send('INVENTORY', 'CREATE_TRANSFER_CANCELLATION', { transferId }, requestContext);
    }
}
