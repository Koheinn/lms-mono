import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../auth/decorators/public.decorator';
import { HealthService, HealthStatus } from './health.service';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Application and database health check' })
  @ApiOkResponse({
    description: 'Wrapped health payload (`data` + `meta`)',
  })
  check(): Promise<HealthStatus> {
    return this.healthService.check();
  }
}
