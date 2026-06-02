import { Controller, Post, Body, Headers, UnauthorizedException } from '@nestjs/common';
import { PushNotificationService } from './push.service';
import { NotificationsService } from './notifications.service';

import { PrismaService } from '../../config/database/prisma.service';

@Controller('notifications/broadcast')
export class BroadcastController {
  constructor(
    private readonly pushService: PushNotificationService,
    private readonly notificationsService: NotificationsService,
    private readonly prisma: PrismaService,
  ) {}

  @Post()
  async broadcastFromAdmin(
    @Headers('x-api-key') apiKey: string,
    @Body() body: any,
  ) {
    const validKey = process.env.ADMIN_API_KEY || 'edusphere-admin-internal-k3y-2026';
    if (apiKey !== validKey) {
      throw new UnauthorizedException('Invalid API Key');
    }

    const { title, message, targetType, targetRole, schoolId } = body;

    // Based on targetType (ALL, ROLE), broadcast to users
    // For now, if ALL, we just use PushNotificationService.sendBroadcast
    if (targetType === 'ALL') {
      await this.pushService.sendBroadcast({ title, body: message, icon: '/school-logo.png' });
      
      // Save it to database as an announcement
      await this.prisma.announcement.create({
        data: {
          title: title || 'Global Broadcast',
          content: message,
          targetAudience: ['ALL'],
          isPublished: true,
          publishedAt: new Date(),
          createdBy: 'ADMIN',
        }
      });

      return { success: true, data: { sent: 1 } }; 
    }

    // Role-based or school-based logic would query users and then call `sendToUser`
    // Placeholder for now
    return { success: true, data: { sent: 0 } };
  }
}
