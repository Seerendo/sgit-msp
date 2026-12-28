import { Controller, Get, Version } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SwaggerResponses } from 'lib/responses/jsend.doc';

import { Public } from 'lib/shared/decorators/public.decorator';

@ApiTags('Salud')
@Controller('health')
export class HealthController {
    @Get()
    @Version('1')
    @SwaggerResponses()
    @Public()
    health() {
        return { service: 'api-gateway', status: 'ok', time: new Date().toISOString() };
    }
}
