import { Controller, Get, UseInterceptors } from '@nestjs/common';
import { AnalyticsService } from './analytics.service';
import { Roles } from '../../common/decorators/roles.decorator';
import { AdminRole } from '@prisma/client';
import { AuditLogInterceptor } from '../../common/interceptors/audit-log.interceptor';

@Controller('analytics')
@UseInterceptors(AuditLogInterceptor)
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('dashboard')
  @Roles(AdminRole.SUPER_ADMIN, AdminRole.SUPPORT_ADMIN)
  getDashboardStats() {
    return this.analyticsService.getDashboardStats();
  }
}
