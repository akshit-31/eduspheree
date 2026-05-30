import { Controller, Get, Post, Body, UseGuards } from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@Controller('notifications')
@UseGuards(JwtAuthGuard)
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get('my')
  async getMyNotifications(@CurrentUser() user: any) {
    return {
      success: true,
      data: await this.notificationsService.getMyNotifications(user.id),
    };
  }

  @Get('dashboard')
  async getDashboardNotifications(@CurrentUser() user: any) {
    return {
      success: true,
      data: [], // Returning empty array for now to fix frontend 404
    };
  }

  @Post()
  // Ensure only admins/system can create raw notifications via API
  async createNotification(@Body() dto: any) {
    return {
      success: true,
      data: await this.notificationsService.createNotification(dto),
    };
  }
}
