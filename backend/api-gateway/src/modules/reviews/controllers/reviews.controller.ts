import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query, Version } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { SwaggerResponses } from 'lib/responses/jsend.doc';

import { Ctx } from 'lib/context/request-context';
import type { RequestContext } from 'lib/context/request-context';
import { APPROVE, AppModule, VIEW, perm } from 'lib/shared/constants/permissions';
import { RequirePermissions } from 'lib/shared/decorators/require-permissions.decorator';

import { PendingQueryDto, ReturnInventoryDto } from '../dto/reviews.dto';
import { ReviewsService } from '../services/reviews.service';

@ApiTags('Revisión y aprobación')
@ApiBearerAuth()
@Controller('reviews')
export class ReviewsController {
    constructor(private readonly reviewsService: ReviewsService) {}

    /** REV-01 */
    @Get('pending')
    @Version('1')
    @SwaggerResponses()
    @RequirePermissions(perm(AppModule.REVIEW, VIEW))
    pending(@Query() query: PendingQueryDto, @Ctx() requestContext: RequestContext) {
        return this.reviewsService.pending(query, requestContext);
    }

    @Post(':versionId/approve')
    @Version('1')
    @SwaggerResponses()
    @HttpCode(200)
    @RequirePermissions(perm(AppModule.REVIEW, APPROVE))
    approve(@Param('versionId', ParseUUIDPipe) versionId: string, @Ctx() requestContext: RequestContext) {
        return this.reviewsService.approve(versionId, requestContext);
    }

    /** REV-02 */
    @Post(':versionId/return')
    @Version('1')
    @SwaggerResponses()
    @HttpCode(200)
    @RequirePermissions(perm(AppModule.REVIEW, APPROVE))
    return(@Param('versionId', ParseUUIDPipe) versionId: string, @Body() dto: ReturnInventoryDto, @Ctx() requestContext: RequestContext) {
        return this.reviewsService.return(versionId, dto, requestContext);
    }
}
