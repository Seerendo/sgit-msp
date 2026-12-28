import { Injectable } from '@nestjs/common';

import type { RequestContext } from 'lib/context/request-context';
import { InventoryContext } from 'lib/shared/constants/inventory-contexts';

import { MsClientService } from '../../common/services/ms-client.service';
import { ValidateImportDto } from '../dto/bulk-import.dto';

@Injectable()
export class BulkImportService {
    constructor(private readonly ms: MsClientService) {}

    template(context: InventoryContext, requestContext: RequestContext) {
        return this.ms.send('INVENTORY', 'GENERATE_IMPORT_TEMPLATE', { context }, requestContext);
    }
    validate(dto: ValidateImportDto, requestContext: RequestContext) {
        return this.ms.send('INVENTORY', 'VERIFY_IMPORT', dto, requestContext, 120000);
    }
    confirm(batchId: string, rowVersion: number, requestContext: RequestContext) {
        return this.ms.send('INVENTORY', 'CREATE_IMPORT', { batchId, rowVersion }, requestContext, 120000);
    }
}
