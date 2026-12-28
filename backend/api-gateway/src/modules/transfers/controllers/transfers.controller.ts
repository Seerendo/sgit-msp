import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query, Version } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { SwaggerResponses } from 'lib/responses/jsend.doc';

import { Ctx } from 'lib/context/request-context';
import type { RequestContext } from 'lib/context/request-context';
import { APPROVE, AppModule, CREATE, VIEW, perm } from 'lib/shared/constants/permissions';
import { RequirePermissions } from 'lib/shared/decorators/require-permissions.decorator';

import { ReceiveTransferDto, RequestTransferDto, TransferQueryDto } from '../dto/transfers.dto';
import { TransfersService } from '../services/transfers.service';

@ApiTags('Traslados')
@ApiBearerAuth()
@Controller('transfers')
export class TransfersController {
    constructor(private readonly transfersService: TransfersService) {}

    @Get()
    @Version('1')
    @SwaggerResponses()
    @RequirePermissions(perm(AppModule.TRANSFER, VIEW))
    list(@Query() query: TransferQueryDto, @Ctx() requestContext: RequestContext) {
        return this.transfersService.list(query, requestContext);
    }

    /** TRA-01 */
    @Post()
    @Version('1')
    @SwaggerResponses()
    @RequirePermissions(perm(AppModule.TRANSFER, CREATE))
    request(@Body() dto: RequestTransferDto, @Ctx() requestContext: RequestContext) {
        return this.transfersService.request(dto, requestContext);
    }

    /** TRA-02 */
    @Post(':id/receive')
    @Version('1')
    @SwaggerResponses()
    @HttpCode(200)
    @RequirePermissions(perm(AppModule.TRANSFER, APPROVE))
    receive(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ReceiveTransferDto, @Ctx() requestContext: RequestContext) {
        return this.transfersService.receive(id, dto, requestContext);
    }

    @Post(':id/cancel')
    @Version('1')
    @SwaggerResponses()
    @HttpCode(200)
    @RequirePermissions(perm(AppModule.TRANSFER, CREATE))
    cancel(@Param('id', ParseUUIDPipe) id: string, @Ctx() requestContext: RequestContext) {
        return this.transfersService.cancel(id, requestContext);
    }
}
