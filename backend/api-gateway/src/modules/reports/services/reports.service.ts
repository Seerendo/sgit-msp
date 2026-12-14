import { Injectable } from '@nestjs/common';

import { InventoryPattern } from 'lib/modules/proxy';
import { AuthUser } from 'lib/shared';

import { MsClientService } from '../../common/services/ms-client.service';
import { ExportReportDto, ReportQueryDto } from '../dto/reports.dto';

@Injectable()
export class ReportsService {
    constructor(private readonly ms: MsClientService) {}

    search(query: ReportQueryDto, user: AuthUser) {
        return this.ms.send(this.ms.inventory, InventoryPattern.CON_SEARCH, query, user);
    }
    export(dto: ExportReportDto, user: AuthUser) {
        return this.ms.send(this.ms.inventory, InventoryPattern.REP_EXPORT, dto, user, 120000);
    }
}
