import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  UseGuards,
} from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { PushNotificationService } from './push.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PushSubscriptionDto } from './dto/push-subscription.dto';

@Controller('notifications')
@UseGuards(JwtAuthGuard)
export class NotificationsController {
  constructor(
    private readonly notificationsService: NotificationsService,
    private readonly pushService: PushNotificationService,
  ) {}

  // ─── Settings ──────────────────────────────────────────────────────────────

  /** GET /api/v1/notifications/settings (Global Admin Settings) */
  @Get('settings')
  async getSettings() {
    const settings = await this.notificationsService.getGlobalSettings();
    return { success: true, settings };
  }

  /** PUT /api/v1/notifications/settings (Global Admin Settings) */
  @Put('settings')
  async updateSettings(@Body() dto: any) {
    const settings = await this.notificationsService.updateGlobalSettings(dto);
    return { success: true, message: 'Global Settings saved', settings };
  }

  /** GET /api/v1/notifications/user-settings */
  @Get('user-settings')
  async getUserSettings(@CurrentUser() user: any) {
    const settings = await this.notificationsService.getUserSettings(user.id);
    return { success: true, settings };
  }

  /** PUT /api/v1/notifications/user-settings */
  @Put('user-settings')
  async updateUserSettings(@CurrentUser() user: any, @Body() dto: any) {
    const settings = await this.notificationsService.updateUserSettings(user.id, dto);
    return { success: true, message: 'User Settings saved', settings };
  }

  // ─── In-App Notifications ──────────────────────────────────────────────────

  /** GET /api/v1/notifications — used by NotificationContext.tsx */
  @Get()
  async getNotifications(@CurrentUser() user: any) {
    const notifications = await this.notificationsService.getMyNotifications(user.id);
    const unreadCount = notifications.filter((n) => !n.isRead).length;
    return { success: true, notifications, unreadCount };
  }

  /** GET /api/v1/notifications/my — alias kept for backward compatibility */
  @Get('my')
  async getMyNotifications(@CurrentUser() user: any) {
    const notifications = await this.notificationsService.getMyNotifications(user.id);
    const unreadCount = notifications.filter((n) => !n.isRead).length;
    return { success: true, notifications, unreadCount };
  }

  /** GET /api/v1/notifications/dashboard — returns stats + settings for admin hub + latest 5 for header */
  @Get('dashboard')
  async getDashboardNotifications(@CurrentUser() user: any) {
    const notifications = await this.notificationsService.getMyNotifications(user.id);
    const settings = await this.notificationsService.getGlobalSettings();
    return {
      success: true,
      data: notifications.slice(0, 5),
      unreadCount: notifications.filter((n) => !n.isRead).length,
      settings,
      stats: {
        sentToday: 0,
        scheduledCount: 0,
        pendingCount: 0,
        failedCount: 0,
        monthlyCount: notifications.length,
      },
    };
  }

  /** PUT /api/v1/notifications/:id/read */
  @Put(':id/read')
  async markAsRead(@Param('id') id: string, @CurrentUser() user: any) {
    const notification = await this.notificationsService.markAsRead(id, user.id);
    return { success: true, data: notification };
  }

  /** PUT /api/v1/notifications/mark-all-read */
  @Put('mark-all-read')
  async markAllAsRead(@CurrentUser() user: any) {
    await this.notificationsService.markAllAsRead(user.id);
    return { success: true, message: 'All notifications marked as read' };
  }

  /** DELETE /api/v1/notifications/:id */
  @Delete(':id')
  async deleteNotification(@Param('id') id: string, @CurrentUser() user: any) {
    await this.notificationsService.deleteNotification(id, user.id);
    return { success: true, message: 'Notification deleted' };
  }

  /** POST /api/v1/notifications — system/admin create notification */
  @Post()
  async createNotification(@Body() dto: any) {
    const notification = await this.notificationsService.createNotification(dto);
    return { success: true, data: notification };
  }

  // ─── Web Push (VAPID) ──────────────────────────────────────────────────────

  /** GET /api/v1/notifications/vapid-public-key — client fetches this to subscribe */
  @Get('vapid-public-key')
  getVapidPublicKey() {
    return { success: true, publicKey: this.pushService.getPublicKey() };
  }

  /** POST /api/v1/notifications/push-subscribe */
  @Post('push-subscribe')
  async subscribePush(@CurrentUser() user: any, @Body() dto: PushSubscriptionDto) {
    await this.pushService.subscribe(user.id, dto);
    return { success: true, message: 'Push subscription saved' };
  }

  /** DELETE /api/v1/notifications/push-unsubscribe */
  @Delete('push-unsubscribe')
  async unsubscribePush(@CurrentUser() user: any, @Body('endpoint') endpoint: string) {
    await this.pushService.unsubscribe(user.id, endpoint);
    return { success: true, message: 'Push subscription removed' };
  }

  /** GET /api/v1/notifications/push-status — check if user has active push subscriptions */
  @Get('push-status')
  async getPushStatus(@CurrentUser() user: any) {
    const count = await this.pushService.getSubscriptionCount(user.id);
    return { success: true, isSubscribed: count > 0, subscriptionCount: count };
  }

  // ─── Templates CRUD ─────────────────────────────────────────────────────────

  /** GET /api/v1/notifications/templates */
  @Get('templates')
  async getTemplates() {
    const templates = await this.notificationsService.getTemplates();
    return { success: true, templates };
  }

  /** POST /api/v1/notifications/templates */
  @Post('templates')
  async createTemplate(@CurrentUser() user: any, @Body() dto: any) {
    const template = await this.notificationsService.createTemplate(user.id, dto);
    return { success: true, template };
  }

  /** PUT /api/v1/notifications/templates/:id */
  @Put('templates/:id')
  async updateTemplate(@Param('id') id: string, @Body() dto: any) {
    const template = await this.notificationsService.updateTemplate(id, dto);
    return { success: true, template };
  }

  /** DELETE /api/v1/notifications/templates/:id */
  @Delete('templates/:id')
  async deleteTemplate(@Param('id') id: string) {
    await this.notificationsService.deleteTemplate(id);
    return { success: true, message: 'Template deleted' };
  }

  // ─── Bulk Send ──────────────────────────────────────────────────────────────

  /** POST /api/v1/notifications/bulk-send */
  @Post('bulk-send')
  async bulkSend(@CurrentUser() user: any, @Body() dto: any) {
    const result = await this.notificationsService.bulkSend(user.id, dto);
    return { success: true, message: `Queued ${result.queued} messages`, ...result };
  }

  // ─── Queue Management ───────────────────────────────────────────────────────

  /** GET /api/v1/notifications/queue */
  @Get('queue')
  async getQueue() {
    const { queue, total } = await this.notificationsService.getQueue();
    return { success: true, queue, pagination: { total, page: 1, limit: 50 } };
  }

  /** POST /api/v1/notifications/retry — retry failed queue entries */
  @Post('retry')
  async retryFailed() {
    const count = await this.notificationsService.retryFailed();
    return { success: true, message: `Retrying ${count} failed messages` };
  }
}
