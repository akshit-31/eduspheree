import { Controller, Get } from '@nestjs/common';
import { PrismaService } from '../../config/prisma/prisma.module';
import { Public } from '../../common/decorators/public.decorator';
import * as os from 'os';

@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get()
  async check() {
    const start = Date.now();

    let dbStatus = false;
    let dbLatencyMs = 0;
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      dbLatencyMs = Date.now() - start;
      dbStatus = true;
    } catch {
      dbLatencyMs = -1;
    }

    const memoryUsage = process.memoryUsage();

    return {
      status: dbStatus ? 'OK' : 'DEGRADED',
      service: 'EduSphere Admin Portal API',
      timestamp: new Date().toISOString(),
      uptime: Math.floor(process.uptime()),
      database: {
        connected: dbStatus,
        latencyMs: dbLatencyMs,
      },
      memory: {
        rss: `${Math.round(memoryUsage.rss / 1024 / 1024)} MB`,
        heapUsed: `${Math.round(memoryUsage.heapUsed / 1024 / 1024)} MB`,
        heapTotal: `${Math.round(memoryUsage.heapTotal / 1024 / 1024)} MB`,
      },
      system: {
        platform: os.platform(),
        loadAvg: os.loadavg(),
      },
    };
  }
}
