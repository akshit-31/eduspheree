import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  UseInterceptors,
  Res,
  StreamableFile,
  Query,
} from '@nestjs/common';
import type { Response } from 'express';
import { SchoolsService } from './schools.service';
import { TenantProxyService } from './tenant-proxy.service';
import { CreateSchoolDto, UpdateSchoolDto } from './dto/schools.dto';
import { Roles } from '../../common/decorators/roles.decorator';
import { AdminRole } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { JwtPayload } from '../../common/decorators/current-user.decorator';
import {
  AuditLog,
  AuditLogInterceptor,
} from '../../common/interceptors/audit-log.interceptor';

@Controller('schools')
@UseInterceptors(AuditLogInterceptor)
export class SchoolsController {
  constructor(
    private readonly schoolsService: SchoolsService,
    private readonly tenantProxyService: TenantProxyService,
  ) {}

  @Post()
  @Roles(AdminRole.SUPER_ADMIN)
  @AuditLog('CREATE', 'School')
  create(
    @Body() createSchoolDto: CreateSchoolDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.schoolsService.create(createSchoolDto, user.userId);
  }

  @Get()
  findAll() {
    return this.schoolsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.schoolsService.findOne(id);
  }

  @Get(':id/activity-logs')
  getActivityLogs(@Param('id') id: string) {
    return this.schoolsService.getActivityLogs(id);
  }

  @Get(':id/usage-stats')
  getUsageStats(@Param('id') id: string) {
    return this.schoolsService.getUsageStats(id);
  }

  // Tenant Proxy Data Endpoints
  @Get(':id/data/students')
  @Roles(AdminRole.SUPER_ADMIN, AdminRole.SUPPORT_ADMIN)
  getStudents(@Param('id') id: string) {
    return this.tenantProxyService.getStudents(id);
  }

  @Get(':id/data/teachers')
  @Roles(AdminRole.SUPER_ADMIN, AdminRole.SUPPORT_ADMIN)
  getTeachers(@Param('id') id: string) {
    return this.tenantProxyService.getTeachers(id);
  }

  @Get(':id/data/classes')
  @Roles(AdminRole.SUPER_ADMIN, AdminRole.SUPPORT_ADMIN)
  getClasses(@Param('id') id: string) {
    return this.tenantProxyService.getClasses(id);
  }

  @Get(':id/data/fees')
  @Roles(AdminRole.SUPER_ADMIN, AdminRole.SUPPORT_ADMIN)
  getFees(@Param('id') id: string) {
    return this.tenantProxyService.getFees(id);
  }

  @Get(':id/data/attendance')
  @Roles(AdminRole.SUPER_ADMIN, AdminRole.SUPPORT_ADMIN)
  getAttendance(@Param('id') id: string) {
    return this.tenantProxyService.getAttendance(id);
  }

  @Get(':id/export-data')
  @Roles(AdminRole.SUPER_ADMIN)
  @AuditLog('EXPORT_DB', 'School')
  async exportData(
    @Param('id') id: string,
    @Res({ passthrough: true }) res: Response,
    @Query('type') type?: string,
    @Query('classId') classId?: string,
  ) {
    const buffer = await this.schoolsService.exportSchoolData(id, type, classId);
    
    // Using the school ID for the filename. A real app might look up the school code.
    const dateStr = new Date().toISOString().split('T')[0];
    const filename = `school_${id}_backup_${dateStr}.xlsx`;
    
    res.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${filename}"`,
    });
    
    return new StreamableFile(buffer);
  }

  @Patch(':id')
  @Roles(AdminRole.SUPER_ADMIN)
  @AuditLog('UPDATE', 'School')
  update(@Param('id') id: string, @Body() updateSchoolDto: UpdateSchoolDto) {
    return this.schoolsService.update(id, updateSchoolDto);
  }

  @Patch(':id/activate')
  @Roles(AdminRole.SUPER_ADMIN)
  @AuditLog('ACTIVATE', 'School')
  activate(@Param('id') id: string) {
    return this.schoolsService.activate(id);
  }

  @Patch(':id/deactivate')
  @Roles(AdminRole.SUPER_ADMIN)
  @AuditLog('DEACTIVATE', 'School')
  deactivate(@Param('id') id: string) {
    return this.schoolsService.deactivate(id);
  }

  @Delete(':id')
  @Roles(AdminRole.SUPER_ADMIN)
  @AuditLog('DELETE', 'School')
  remove(@Param('id') id: string) {
    return this.schoolsService.remove(id);
  }
}
