import { Controller, Get, Post, Put, Delete, Body, Param, Query, UseGuards } from '@nestjs/common';
import { FeesService } from './fees.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { UserRole } from '@prisma/client';

@Controller('fees')
@UseGuards(JwtAuthGuard, RolesGuard)
export class FeesController {
  constructor(private readonly feesService: FeesService) {}

  @Get('structures')
  async getStructures(@Query() query: any) {
    return {
      success: true,
      structures: await this.feesService.getStructures(query),
    };
  }

  @Get('structures/:id')
  async getStructureById(@Param('id') id: string) {
    return {
      success: true,
      structure: await this.feesService.getStructureById(id),
    };
  }

  @Post('structures')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.ACCOUNTANT)
  async createFeeStructure(@Body() dto: any) {
    return {
      success: true,
      data: await this.feesService.createFeeStructure(dto),
    };
  }

  @Put('structures/:id')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.ACCOUNTANT)
  async updateStructure(@Param('id') id: string, @Body() dto: any) {
    return {
      success: true,
      data: await this.feesService.updateStructure(id, dto),
    };
  }

  @Delete('structures/:id')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.ACCOUNTANT)
  async deleteStructure(@Param('id') id: string) {
    await this.feesService.deleteStructure(id);
    return {
      success: true,
      message: 'Fee structure deleted successfully',
    };
  }

  @Get('ledger/:studentId')
  async getStudentLedger(
    @Param('studentId') studentId: string,
    @Query('academicYearId') academicYearId: string,
  ) {
    return {
      success: true,
      data: await this.feesService.getStudentLedger(studentId, academicYearId),
    };
  }

  @Get('payments')
  async getPayments(@Query() query: any) {
    return {
      success: true,
      payments: await this.feesService.getPayments(query),
    };
  }

  @Post('payments')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.ACCOUNTANT)
  async recordPayment(@Body() dto: any) {
    return {
      success: true,
      data: await this.feesService.recordPayment(dto),
    };
  }

  @Get('students/:studentId/status')
  async getStudentStatus(
    @Param('studentId') studentId: string,
    @Query() query: any,
    @CurrentUser() user: any,
  ) {
    return await this.feesService.getStudentStatus(studentId, query, user.userId);
  }

  @Get('adjustments')
  async getAdjustments() {
    return {
      success: true,
      adjustments: await this.feesService.getAdjustments(),
    };
  }

  @Post('adjustments/request')
  async requestAdjustment(@Body() dto: any, @CurrentUser() user: any) {
    const data = {
      ...dto,
      requestedBy: user.userId,
    };
    return {
      success: true,
      data: await this.feesService.requestAdjustment(data),
    };
  }

  @Put('adjustments/:id/approve')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.ACCOUNTANT)
  async approveAdjustment(
    @Param('id') id: string,
    @Body() dto: any,
    @CurrentUser() user: any,
  ) {
    return {
      success: true,
      data: await this.feesService.approveAdjustment(id, dto.status, dto.remarks, user.userId),
    };
  }

  @Post('refunds')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.ACCOUNTANT)
  async processRefund(@Body() dto: any) {
    return await this.feesService.processRefund(dto);
  }

  @Get('stats')
  async getStats() {
    return await this.feesService.getStats();
  }

  @Get('students')
  async getFeeStudents(@Query() query: any) {
    return {
      success: true,
      students: await this.feesService.getFeeStudents(query),
    };
  }

  @Get('students/:studentId/statement')
  async downloadStatement(@Param('studentId') studentId: string) {
    // Returns text representation which download statement handles as blob
    return "Date, Receipt, Amount\n2026-05-30, REC-FE-1001, 5000";
  }

  @Get('reports/class-wise')
  async getClassWiseReport(@Query() query: any) {
    return await this.feesService.getClassWiseReport(query);
  }
}
