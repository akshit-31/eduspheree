import { Controller, Get, Post, Put, Body, Param, Query, UseGuards } from '@nestjs/common';
import { StudentsService } from './students.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { UserRole } from '@prisma/client';

@Controller('students')
@UseGuards(JwtAuthGuard, RolesGuard)
export class StudentsController {
  constructor(private readonly studentsService: StudentsService) {}

  @Post()
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.PRINCIPAL)
  async createStudent(@Body() dto: any) {
    return {
      success: true,
      student: await this.studentsService.createStudent(dto),
    };
  }

  @Get()
  async getAllStudents(@Query() query: any) {
    const filters: Record<string, any> = {};
    if (query.classId) filters['currentClassId'] = query.classId;
    if (query.sectionId) filters['sectionId'] = query.sectionId;

    const page = parseInt(query.page) || 1;
    const limit = parseInt(query.limit) || 50;
    const search = query.search || '';

    const result = await this.studentsService.getAllStudents(filters, search, page, limit);

    return {
      success: true,
      students: result.students,
      pagination: {
        total: result.total,
        page,
        limit,
        totalPages: Math.ceil(result.total / limit),
      },
    };
  }

  @Get('me')
  async getMe(@CurrentUser() user: any) {
    const students = await this.studentsService.getMe(user.userId);
    return { 
      success: true, 
      student: students.length > 0 ? students[0] : null
    };
  }

  @Post('register')
  async registerStudent(@Body() dto: any) {
    return { 
      success: true, 
      student: await this.studentsService.registerStudent(dto) 
    };
  }

  @Get('documents/:id')
  async getDocuments(@Param('id') id: string) {
    return { 
      success: true, 
      data: await this.studentsService.getDocuments(id) 
    };
  }

  @Get(':id')
  async getStudentById(@Param('id') id: string, @CurrentUser() user: any) {
    if (user.role === UserRole.STUDENT) {
      const myProfile = await this.studentsService.getMe(user.userId);
      if (!myProfile || myProfile.length === 0 || myProfile[0].id !== id) {
        throw new import('@nestjs/common').ForbiddenException('You can only view your own profile');
      }
    }
    return {
      success: true,
      student: await this.studentsService.getStudentById(id),
    };
  }

  @Put(':id')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.PRINCIPAL)
  async updateStudent(@Param('id') id: string, @Body() dto: any) {
    return {
      success: true,
      student: await this.studentsService.updateStudent(id, dto),
    };
  }
}
