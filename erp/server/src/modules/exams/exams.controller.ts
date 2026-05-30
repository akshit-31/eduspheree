import { Controller, Get, Post, Put, Delete, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ExamsService } from './exams.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { UserRole } from '@prisma/client';

@Controller('exams')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ExamsController {
  constructor(private readonly examsService: ExamsService) {}

  @Get()
  async getExams(
    @Query('classId') classId: string,
    @Query('academicYearId') academicYearId: string,
  ) {
    return {
      success: true,
      data: await this.examsService.getExams(classId, academicYearId),
    };
  }

  @Get('teacher-tasks')
  @Roles(UserRole.TEACHER, UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async getTeacherTasks() {
    return {
      success: true,
      data: await this.examsService.getTeacherTasks(),
    };
  }

  @Get('student')
  async getStudentExams() {
    return {
      success: true,
      data: await this.examsService.getStudentExams(),
    };
  }

  @Get('students/:studentId/results')
  async getStudentResults(
    @Param('studentId') studentId: string,
    @Query() query: any,
    @CurrentUser() user: any,
  ) {
    const params = {
      ...query,
      userId: user.userId,
    };
    return {
      success: true,
      data: await this.examsService.getStudentResults(studentId, params),
    };
  }

  @Get(':id')
  async getExamById(@Param('id') id: string) {
    return {
      success: true,
      data: await this.examsService.getExamById(id),
    };
  }

  @Post()
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.PRINCIPAL)
  async createExam(@Body() dto: any) {
    return {
      success: true,
      data: await this.examsService.createExam(dto),
    };
  }

  @Put(':id')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.PRINCIPAL)
  async updateExam(@Param('id') id: string, @Body() dto: any) {
    return {
      success: true,
      data: await this.examsService.updateExam(id, dto),
    };
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.PRINCIPAL)
  async deleteExam(@Param('id') id: string) {
    await this.examsService.deleteExam(id);
    return {
      success: true,
      message: 'Exam deleted successfully',
    };
  }

  @Post(':id/subjects')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.PRINCIPAL)
  async addSubject(@Param('id') id: string, @Body() dto: any) {
    return {
      success: true,
      data: await this.examsService.addSubject(id, dto),
    };
  }

  @Post(':id/marks')
  @Roles(UserRole.TEACHER, UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async enterMarks(@Param('id') id: string, @Body() dto: any) {
    return {
      success: true,
      data: await this.examsService.enterMarks(id, dto),
    };
  }

  @Get(':id/consolidated')
  async getConsolidated(@Param('id') id: string) {
    return {
      success: true,
      data: await this.examsService.getConsolidated(id),
    };
  }

  @Put(':id/freeze')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.PRINCIPAL)
  async freeze(@Param('id') id: string, @CurrentUser() user: any) {
    return {
      success: true,
      data: await this.examsService.freeze(id, user.userId),
    };
  }

  @Put(':id/unfreeze')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.PRINCIPAL)
  async unfreeze(@Param('id') id: string) {
    return {
      success: true,
      data: await this.examsService.unfreeze(id),
    };
  }

  @Post('results')
  @Roles(UserRole.TEACHER, UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async submitResults(@Body() dto: any) {
    return {
      success: true,
      data: await this.examsService.submitResults(dto),
    };
  }

  @Get(':id/report')
  async getReport(@Param('id') id: string, @Query() query: any) {
    return {
      success: true,
      data: await this.examsService.getReport(id, query),
    };
  }
}
