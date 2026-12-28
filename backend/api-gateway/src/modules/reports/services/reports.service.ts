import { Injectable } from '@nestjs/common';

import type { RequestContext } from 'lib/context/request-context';

import { MsClientService } from '../../common/services/ms-client.service';
import { ExportReportDto, ReportQueryDto } from '../dto/reports.dto';

@Injectable()
export class ReportsService {
    constructor(private readonly ms: MsClientService) {}

    search(query: ReportQueryDto, requestContext: RequestContext) {
        return this.ms.send('INVENTORY', 'SEARCH_INVENTORY', query, requestContext);
    }
    export(dto: ExportReportDto, requestContext: RequestContext) {
        return this.ms.send('INVENTORY', 'GENERATE_REPORT', dto, requestContext, 120000);
    }
}
