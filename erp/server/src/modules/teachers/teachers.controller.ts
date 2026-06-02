import { Controller, Get, Post, Put, Body, Param, Query, UseGuards } from '@nestjs/common';
import { TeachersService } from './teachers.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { UserRole } from '@prisma/client';

@Controller('teachers')
@UseGuards(JwtAuthGuard, RolesGuard)
export class TeachersController {
  constructor(private readonly teachersService: TeachersService) {}

  @Get()
  async getAllTeachers(@Query() query: any) {
    const result = await this.teachersService.findAll(query);
    return {
      success: true,
      teachers: result.teachers,
      pagination: {
        total: result.total,
        page: result.page,
        limit: result.limit,
        totalPages: result.totalPages,
      },
    };
  }

  @Get('my-classes')
  async getMyClasses(@CurrentUser() user: any) {
    return {
      success: true,
      classes: await this.teachersService.getMyClasses(user.userId),
    };
  }

  @Get('my-schedule')
  async getMySchedule(@CurrentUser() user: any) {
    return {
      success: true,
      schedule: await this.teachersService.getMySchedule(user.userId),
    };
  }

  @Get(':id')
  async getTeacherById(@Param('id') id: string, @CurrentUser() user: any) {
    if (user.role === UserRole.TEACHER) {
      const myProfile = await this.teachersService.findOne(id);
      if (!myProfile || myProfile.userId !== user.userId) {
        throw new import('@nestjs/common').ForbiddenException('You can only view your own profile');
      }
    }
    return {
      success: true,
      teacher: await this.teachersService.findOne(id),
    };
  }

  @Post()
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async createTeacher(@Body() dto: any) {
    return {
      success: true,
      teacher: await this.teachersService.create(dto),
    };
  }

  @Put(':id')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async updateTeacher(@Param('id') id: string, @Body() dto: any) {
    return {
      success: true,
      teacher: await this.teachersService.update(id, dto),
    };
  }

  @Post(':id/subjects')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async assignSubject(@Param('id') id: string, @Body('subjectId') subjectId: string) {
    return await this.teachersService.assignSubject(id, subjectId);
  }
}
