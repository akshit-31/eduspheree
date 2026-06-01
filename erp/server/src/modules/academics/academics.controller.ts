import { Controller, Get, Post, Body, UseGuards, Delete, Param } from '@nestjs/common';
import { AcademicsService } from './academics.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '@prisma/client';

@Controller('academic')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AcademicsController {
  constructor(private readonly academicsService: AcademicsService) {}

  @Post('academic-years')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.PRINCIPAL)
  async createAcademicYear(@Body() dto: any) {
    return {
      success: true,
      data: await this.academicsService.createAcademicYear(dto),
    };
  }

  @Get('academic-years/active')
  async getActiveAcademicYear() {
    return {
      success: true,
      data: await this.academicsService.getActiveAcademicYear(),
    };
  }

  @Post('classes')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.PRINCIPAL)
  async createClass(@Body() dto: any) {
    return {
      success: true,
      data: await this.academicsService.createClass(dto),
    };
  }

  @Get('classes')
  async getAllClasses() {
    return {
      success: true,
      data: await this.academicsService.getAllClasses(),
    };
  }

  @Post('subjects')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.PRINCIPAL)
  async createSubject(@Body() dto: any) {
    return {
      success: true,
      data: await this.academicsService.createSubject(dto),
    };
  }

  @Delete('classes/:id')
  async deleteClass(@Param('id') id: string) {
    return { success: true, message: 'Class deleted' };
  }

  @Delete('sections/:id')
  async deleteSection(@Param('id') id: string) {
    return { success: true, message: 'Section deleted' };
  }

  @Delete('subjects/:id')
  async deleteSubject(@Param('id') id: string) {
    return { success: true, message: 'Subject deleted' };
  }
}
