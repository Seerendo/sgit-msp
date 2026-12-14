import { Injectable } from '@nestjs/common';

import { InventoryPattern } from 'lib/modules/proxy';
import { AuthUser, InventoryContext } from 'lib/shared';

import { MsClientService } from '../../common/services/ms-client.service';
import { ValidateImportDto } from '../dto/bulk-import.dto';

@Injectable()
export class BulkImportService {
    constructor(private readonly ms: MsClientService) {}

    template(context: InventoryContext, user: AuthUser) {
        return this.ms.send(this.ms.inventory, InventoryPattern.IMP_TEMPLATE, { context }, user);
    }
    validate(dto: ValidateImportDto, user: AuthUser) {
        return this.ms.send(this.ms.inventory, InventoryPattern.IMP_VALIDATE, dto, user, 120000);
    }
    confirm(batchId: string, rowVersion: number, user: AuthUser) {
        return this.ms.send(this.ms.inventory, InventoryPattern.IMP_CONFIRM, { batchId, rowVersion }, user, 120000);
    }
}
