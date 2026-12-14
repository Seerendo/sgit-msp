import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { AppModule, APPROVE, AuthUser, CREATE, CurrentUser, perm, RequirePermissions, VIEW } from 'lib/shared';

import { ReceiveTransferDto, RequestTransferDto, TransferQueryDto } from '../dto/transfers.dto';
import { TransfersService } from '../services/transfers.service';

@ApiTags('Traslados')
@ApiBearerAuth()
@Controller('transfers')
export class TransfersController {
    constructor(private readonly transfersService: TransfersService) {}

    @Get()
    @RequirePermissions(perm(AppModule.TRANSFER, VIEW))
    list(@Query() query: TransferQueryDto, @CurrentUser() user: AuthUser) {
        return this.transfersService.list(query, user);
    }

    /** TRA-01 */
    @Post()
    @RequirePermissions(perm(AppModule.TRANSFER, CREATE))
    request(@Body() dto: RequestTransferDto, @CurrentUser() user: AuthUser) {
        return this.transfersService.request(dto, user);
    }

    /** TRA-02 */
    @Post(':id/receive')
    @HttpCode(200)
    @RequirePermissions(perm(AppModule.TRANSFER, APPROVE))
    receive(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ReceiveTransferDto, @CurrentUser() user: AuthUser) {
        return this.transfersService.receive(id, dto, user);
    }

    @Post(':id/cancel')
    @HttpCode(200)
    @RequirePermissions(perm(AppModule.TRANSFER, CREATE))
    cancel(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
        return this.transfersService.cancel(id, user);
    }
}
