import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';

import { Public } from 'lib/shared';

@ApiTags('Salud')
@Controller('health')
export class HealthController {
    @Get()
    @Public()
    health() {
        return { service: 'api-gateway', status: 'ok', time: new Date().toISOString() };
    }
}
