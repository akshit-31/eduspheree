import { Controller, Post, Get, Body, UseGuards } from '@nestjs/common';
import { GlobalNotificationsService } from './global-notifications.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@Controller('admin/notifications')
// Need proper admin guards here, assuming standard AuthGuard applied globally or we apply it here
export class GlobalNotificationsController {
  constructor(private readonly globalNotificationsService: GlobalNotificationsService) {}

  @Post('broadcast')
  async broadcast(@Body() body: any, @CurrentUser() user: any) {
    return this.globalNotificationsService.broadcastNotification({
      title: body.title,
      message: body.message,
      targetType: body.targetType,
      targetRole: body.targetRole,
      schoolId: body.schoolId,
    }, user?.id || 'system');
  }

  @Get('broadcasts')
  async getBroadcasts() {
    return { success: true, data: await this.globalNotificationsService.getBroadcasts() };
  }
}
