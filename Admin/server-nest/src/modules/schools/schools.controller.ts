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
} from '@nestjs/common';
import { SchoolsService } from './schools.service';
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
  constructor(private readonly schoolsService: SchoolsService) {}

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

  @Get(':id/export-data')
  @Roles(AdminRole.SUPER_ADMIN)
  @AuditLog('EXPORT_DB', 'School')
  exportData(@Param('id') id: string) {
    return this.schoolsService.exportSchoolData(id);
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
