import { Controller, Get, Post, Put, Patch, Body, Param, Query, UseGuards } from '@nestjs/common';
import { HrService } from './hr.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { UserRole, EmployeeStatus } from '@prisma/client';

@Controller('hr')
@UseGuards(JwtAuthGuard, RolesGuard)
export class HrController {
  constructor(private readonly hrService: HrService) {}

  @Get()
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.HR_MANAGER, UserRole.PRINCIPAL)
  async getAllEmployees(@Query() query: any) {
    const result = await this.hrService.getAllEmployees(query);
    return {
      success: true,
      employees: result.employees,
      pagination: result.pagination,
    };
  }

  @Post()
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.HR_MANAGER)
  async createEmployee(@Body() dto: any) {
    return {
      success: true,
      employee: await this.hrService.createEmployee(dto),
    };
  }

  @Get('leaves/my-balances')
  async getMyLeaveBalances(@CurrentUser() user: any, @Query('academicYearId') academicYearId?: string) {
    const balances = await this.hrService.getMyLeaveBalances(user.userId, academicYearId);
    return {
      success: true,
      balances,
    };
  }

  @Post('leaves/request')
  async requestLeave(@CurrentUser() user: any, @Body() dto: any) {
    return {
      success: true,
      data: await this.hrService.requestLeave(user.userId, dto),
    };
  }

  @Post('leaves/initialize')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.HR_MANAGER)
  async initializeLeaves(@Body() dto: any) {
    return {
      success: true,
      balances: await this.hrService.initializeLeaves(dto.employeeId, dto.academicYearId),
    };
  }

  @Post('leaves/:id/process')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.HR_MANAGER)
  async processLeave(
    @Param('id') id: string,
    @Body() dto: any,
    @CurrentUser() user: any,
  ) {
    return {
      success: true,
      data: await this.hrService.processLeave(id, dto.status, dto.remarks, user.userId),
    };
  }

  @Post('reviews')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.HR_MANAGER, UserRole.PRINCIPAL)
  async createReview(@Body() dto: any, @CurrentUser() user: any) {
    return {
      success: true,
      data: await this.hrService.createReview(dto, user.userId),
    };
  }

  @Get(':id/reviews')
  async getReviews(@Param('id') id: string) {
    return {
      success: true,
      reviews: await this.hrService.getEmployeeReviews(id),
    };
  }

  @Patch('reviews/:id/acknowledge')
  async acknowledgeReview(@Param('id') id: string) {
    return {
      success: true,
      data: await this.hrService.acknowledgeReview(id),
    };
  }

  @Get(':id')
  async getEmployeeById(@Param('id') id: string) {
    return {
      success: true,
      employee: await this.hrService.getEmployeeById(id),
    };
  }

  @Put(':id')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.HR_MANAGER)
  async updateEmployee(@Param('id') id: string, @Body() dto: any) {
    return {
      success: true,
      employee: await this.hrService.updateEmployee(id, dto),
    };
  }

  @Patch(':id/status')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.HR_MANAGER)
  async toggleStatus(
    @Param('id') id: string,
    @Body() dto: any,
  ) {
    return {
      success: true,
      employee: await this.hrService.toggleStatus(id, dto.isActive, dto.status),
    };
  }

  @Post('teacher')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.HR_MANAGER)
  async createTeacher(@Body() dto: any) {
    return {
      success: true,
      employee: await this.hrService.createTeacher(dto),
    };
  }

  @Post('staff')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.HR_MANAGER)
  async createStaff(@Body() dto: any) {
    return {
      success: true,
      employee: await this.hrService.createStaff(dto),
    };
  }

  @Put('employees/:type/:id/status')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.HR_MANAGER)
  async updateStatus(
    @Param('type') type: 'teacher' | 'staff',
    @Param('id') id: string,
    @Body('status') status: EmployeeStatus,
  ) {
    return {
      success: true,
      data: await this.hrService.updateStatus(type, id, status),
    };
  }
}
