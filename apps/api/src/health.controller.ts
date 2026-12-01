/** Liveness endpoint (public, unguarded). */
import { Controller, Get } from '@nestjs/common';

@Controller('api/v1/health')
export class HealthController {
  @Get()
  health(): { status: 'ok'; service: 'ezgit-api' } {
    return { status: 'ok', service: 'ezgit-api' };
  }
}
