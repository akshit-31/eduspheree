import { Controller, Get, Post, Body, Param, UseGuards } from '@nestjs/common';
import { TimetableService } from './timetable.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '@prisma/client';

@Controller('academic/timetables')
@UseGuards(JwtAuthGuard, RolesGuard)
export class TimetableController {
  constructor(private readonly timetableService: TimetableService) {}

  @Post()
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.PRINCIPAL)
  async createTimetable(@Body() dto: any) {
    return {
      success: true,
      data: await this.timetableService.createTimetable(dto),
    };
  }

  @Get('class/:classId')
  async getClassTimetable(@Param('classId') classId: string) {
    return {
      success: true,
      data: await this.timetableService.getClassTimetable(classId),
    };
  }

  @Post(':id/slots')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.PRINCIPAL)
  async addSlot(@Param('id') timetableId: string, @Body() dto: any) {
    return {
      success: true,
      data: await this.timetableService.addSlot(timetableId, dto),
    };
  }
}
