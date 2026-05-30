import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { DashboardService } from './dashboard.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '@prisma/client';

@Controller('dashboard')
@UseGuards(JwtAuthGuard, RolesGuard)
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('stats')
  async getStats() {
    return { success: true, stats: await this.dashboardService.getStats() };
  }

  @Get('activities')
  async getActivities(@Query('limit') limit?: string) {
    const count = limit ? parseInt(limit, 10) : 8;
    return { success: true, activities: await this.dashboardService.getRecentActivities(count) };
  }

  @Get('upcoming-exams')
  async getUpcomingExams(@Query('limit') limit?: string) {
    const count = limit ? parseInt(limit, 10) : 5;
    return { success: true, exams: await this.dashboardService.getUpcomingExams(count) };
  }

  @Get('fee-summary')
  async getFeeSummary() {
    return { success: true, summary: await this.dashboardService.getFeeCollectionSummary() };
  }

  @Get('accountant-stats')
  async getAccountantStats() {
    return { success: true, ...(await this.dashboardService.getAccountantStats()) };
  }

  @Get('attendance-trend')
  async getAttendanceTrend() {
    return {
      success: true,
      data: {
        labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
        datasets: [{ label: 'Present', data: [92, 88, 95, 90, 87, 91] }],
      },
    };
  }

  @Get('admission-stats')
  async getAdmissionStats() {
    return {
      success: true,
      data: {
        labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May'],
        datasets: [{ label: 'Admissions', data: [12, 19, 8, 15, 22] }],
      },
    };
  }

  @Get('finance-stats')
  async getFinanceStats() {
    return {
      success: true,
      data: {
        labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May'],
        datasets: [{ label: 'Collection', data: [150000, 230000, 180000, 290000, 250000] }],
      },
    };
  }

  @Get('library-stats')
  async getLibraryStats() {
    return {
      success: true,
      data: {
        labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May'],
        datasets: [{ label: 'Books Issued', data: [45, 52, 38, 61, 55] }],
      },
    };
  }

  @Get('hr-stats')
  async getHrStats() {
    return {
      success: true,
      data: {
        labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
        datasets: [{ label: 'Staff Present', data: [42, 45, 44, 43, 40, 38] }],
      },
    };
  }
}

