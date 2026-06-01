import { Controller, Get, Patch, Body, UseInterceptors } from '@nestjs/common';
import { ProfileService } from './profile.service';
import { UpdateProfileDto, ChangePasswordDto } from './dto/profile.dto';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { JwtPayload } from '../../common/decorators/current-user.decorator';
import {
  AuditLog,
  AuditLogInterceptor,
} from '../../common/interceptors/audit-log.interceptor';

@Controller('profile')
@UseInterceptors(AuditLogInterceptor)
export class ProfileController {
  constructor(private readonly profileService: ProfileService) {}

  @Get()
  getProfile(@CurrentUser() user: JwtPayload) {
    return this.profileService.getProfile(user.userId);
  }

  @Patch()
  @AuditLog('UPDATE', 'Profile')
  updateProfile(
    @CurrentUser() user: JwtPayload,
    @Body() updateProfileDto: UpdateProfileDto,
  ) {
    return this.profileService.updateProfile(user.userId, updateProfileDto);
  }

  @Patch('password')
  @AuditLog('CHANGE_PASSWORD', 'Profile')
  changePassword(
    @CurrentUser() user: JwtPayload,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.profileService.changePassword(user.userId, dto);
  }
}
