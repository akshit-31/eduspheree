import { Controller, Get, Post, Delete, Body, Param, Query, UseGuards } from '@nestjs/common';
import { AttendanceService } from './attendance.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { UserRole } from '@prisma/client';

@Controller('attendance')
export class AttendanceController {
  constructor(private readonly attendanceService: AttendanceService) {}

  @Post('mark')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.TEACHER)
  async markManualAttendance(@Body() dto: any, @CurrentUser() user: any) {
    return {
      success: true,
      data: await this.attendanceService.markManualAttendance(dto, user.userId),
    };
  }

  @Post('qr-scan')
  async processScanAttendance(@Body() dto: any) {
    return {
      success: true,
      data: await this.attendanceService.processScanAttendance(dto),
    };
  }

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  async getAttendanceRecords(@Query() query: any) {
    return {
      success: true,
      data: await this.attendanceService.getAttendanceRecords(query),
    };
  }

  @Get('date')
  @UseGuards(JwtAuthGuard, RolesGuard)
  async getRecordsByDate(@Query() query: any) {
    return await this.attendanceService.getRecordsByDate(query);
  }

  @Get('analytics')
  async getAnalytics(@Query() query: any) {
    return await this.attendanceService.getAnalytics(query);
  }

  @Get('my')
  @UseGuards(JwtAuthGuard)
  async getMyAttendance(@CurrentUser() user: any) {
    return { 
      success: true, 
      data: await this.attendanceService.getMyAttendance(user.userId, user.role) 
    };
  }

  @Get('report')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.PRINCIPAL)
  async getReport(@Query() query: any) {
    return { 
      success: true, 
      data: await this.attendanceService.getReport(query) 
    };
  }

  @Post('bulk')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.TEACHER)
  async markBulkAttendance(@Body() dto: any, @CurrentUser() user: any) {
    const result = await this.attendanceService.markBulkAttendance(dto, user.userId);
    return { message: 'Bulk attendance marked', ...result };
  }

  // Slot Management
  @Post('slots')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.TEACHER)
  async createSlot(@Body() dto: any, @CurrentUser() user: any) {
    return await this.attendanceService.createSlot(dto, user.userId);
  }

  @Get('slots')
  @UseGuards(JwtAuthGuard, RolesGuard)
  async getSlots(@Query() query: any) {
    return await this.attendanceService.getSlots(query);
  }

  @Get('slots/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  async getSlotDetails(@Param('id') id: string) {
    return await this.attendanceService.getSlotDetails(id);
  }

  @Delete('slots/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.TEACHER)
  async deleteSlot(@Param('id') id: string) {
    return await this.attendanceService.deleteSlot(id);
  }

  @Post('slots/:id/submit')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.TEACHER)
  async submitSlotAttendance(
    @Param('id') id: string,
    @Body('attendanceData') attendanceData: any[],
  ) {
    return await this.attendanceService.submitSlotAttendance(id, attendanceData);
  }

  @Post('staff-batch')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.HR_MANAGER)
  async submitStaffAttendance(@Body() dto: any) {
    return await this.attendanceService.submitStaffAttendance(dto);
  }
}
