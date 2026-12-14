import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { AppModule, APPROVE, AuthUser, CurrentUser, perm, RequirePermissions, VIEW } from 'lib/shared';

import { PendingQueryDto, ReturnInventoryDto } from '../dto/reviews.dto';
import { ReviewsService } from '../services/reviews.service';

@ApiTags('Revisión y aprobación')
@ApiBearerAuth()
@Controller('reviews')
export class ReviewsController {
    constructor(private readonly reviewsService: ReviewsService) {}

    /** REV-01 */
    @Get('pending')
    @RequirePermissions(perm(AppModule.REVIEW, VIEW))
    pending(@Query() query: PendingQueryDto, @CurrentUser() user: AuthUser) {
        return this.reviewsService.pending(query, user);
    }

    @Post(':versionId/approve')
    @HttpCode(200)
    @RequirePermissions(perm(AppModule.REVIEW, APPROVE))
    approve(@Param('versionId', ParseUUIDPipe) versionId: string, @CurrentUser() user: AuthUser) {
        return this.reviewsService.approve(versionId, user);
    }

    /** REV-02 */
    @Post(':versionId/return')
    @HttpCode(200)
    @RequirePermissions(perm(AppModule.REVIEW, APPROVE))
    return(@Param('versionId', ParseUUIDPipe) versionId: string, @Body() dto: ReturnInventoryDto, @CurrentUser() user: AuthUser) {
        return this.reviewsService.return(versionId, dto, user);
    }
}
