import { Controller, Get, Post, Put, Patch, Body, Param, Query, UseGuards, ForbiddenException } from '@nestjs/common';
import { UsersService } from './users.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { UserRole } from '@prisma/client';

@Controller('users')
@UseGuards(JwtAuthGuard, RolesGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.PRINCIPAL)
  async findAll(@Query() query: any) {
    const users = await this.usersService.findAll(query);
    return {
      success: true,
      users,
      total: users.length,
    };
  }

  @Get(':id')
  async findOne(@Param('id') id: string, @CurrentUser() user: any) {
    const roles = user.roles || [user.role];
    if (user.userId !== id && !roles.some((r: string) => ['SUPER_ADMIN', 'ADMIN', 'PRINCIPAL'].includes(r))) {
      throw new ForbiddenException('You can only view your own profile');
    }
    return {
      success: true,
      user: await this.usersService.findOne(id),
    };
  }

  @Get(':id/qr')
  async getQr(@Param('id') id: string, @CurrentUser() user: any) {
    const roles = user.roles || [user.role];
    if (user.userId !== id && !roles.some((r: string) => ['SUPER_ADMIN', 'ADMIN', 'PRINCIPAL'].includes(r))) {
      throw new ForbiddenException('You can only view your own QR code');
    }
    const targetUser = await this.usersService.findOne(id) as any;
    return { success: true, qrCode: targetUser.qrCode, qrIssued: targetUser.qrIssued };
  }

  @Put(':id')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async update(@Param('id') id: string, @Body() dto: any) {
    return {
      success: true,
      user: await this.usersService.update(id, dto),
    };
  }

  @Put(':id/roles')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async updateRoles(@Param('id') id: string, @Body() dto: any) {
    return {
      success: true,
      user: await this.usersService.updateRoles(id, dto),
    };
  }

  @Patch(':id/avatar')
  async updateAvatar(@Param('id') id: string, @Body() dto: any) {
    return {
      success: true,
      user: await this.usersService.updateAvatar(id, dto),
    };
  }

  @Post('me/change-password')
  async changePassword(@CurrentUser() user: any, @Body() dto: any) {
    return await this.usersService.changePassword(user.userId, dto);
  }

  @Post(':id/qr/status')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async updateQrStatus(@Param('id') id: string, @Body() dto: any) {
    const res = await this.usersService.updateQrStatus(id, dto);
    return {
      success: true,
      qrIssued: res.qrStatus,
      qrIssuedAt: new Date().toISOString(),
    };
  }

  @Post(':id/qr/regenerate')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async regenerateQr(@Param('id') id: string) {
    const res = await this.usersService.regenerateQr(id);
    return {
      success: true,
      qrCode: res.qrCode,
    };
  }

  @Post(':id/reset-password')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async resetPassword(@Param('id') id: string) {
    return { success: true, message: 'Password reset' };
  }
}
