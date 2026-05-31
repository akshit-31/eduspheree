import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseInterceptors,
} from '@nestjs/common';
import { AdminUsersService } from './admin-users.service';
import { CreateAdminUserDto, UpdateAdminUserDto } from './dto/admin-users.dto';
import { Roles } from '../../common/decorators/roles.decorator';
import { AdminRole } from '@prisma/client';
import {
  AuditLog,
  AuditLogInterceptor,
} from '../../common/interceptors/audit-log.interceptor';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { JwtPayload } from '../../common/decorators/current-user.decorator';

@Controller('admin-users')
@UseInterceptors(AuditLogInterceptor)
@Roles(AdminRole.SUPER_ADMIN) // Only SUPER_ADMIN can manage other admins
export class AdminUsersController {
  constructor(private readonly adminUsersService: AdminUsersService) {}

  @Post()
  @AuditLog('CREATE', 'AdminUser')
  create(@Body() createAdminUserDto: CreateAdminUserDto) {
    return this.adminUsersService.create(createAdminUserDto);
  }

  @Get()
  findAll() {
    return this.adminUsersService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.adminUsersService.findOne(id);
  }

  @Patch(':id')
  @AuditLog('UPDATE', 'AdminUser')
  update(
    @Param('id') id: string,
    @Body() updateAdminUserDto: UpdateAdminUserDto,
  ) {
    return this.adminUsersService.update(id, updateAdminUserDto);
  }

  @Patch(':id/activate')
  @AuditLog('ACTIVATE', 'AdminUser')
  activate(@Param('id') id: string) {
    return this.adminUsersService.activate(id);
  }

  @Patch(':id/deactivate')
  @AuditLog('DEACTIVATE', 'AdminUser')
  deactivate(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.adminUsersService.deactivate(id, user.userId);
  }

  @Delete(':id')
  @AuditLog('DELETE', 'AdminUser')
  remove(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.adminUsersService.remove(id, user.userId);
  }
}
