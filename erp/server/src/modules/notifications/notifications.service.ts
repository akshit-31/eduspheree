import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../config/database/prisma.service';
import { Cron, CronExpression } from '@nestjs/schedule';
import { EventsGateway } from '../socket/events.gateway';

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private prisma: PrismaService,
    private eventsGateway: EventsGateway,
  ) {}

  async createNotification(data: any) {
    const notification = await this.prisma.notification.create({ data });
    
    // Push real-time notification
    this.eventsGateway.notifyUser(data.userId, 'new_notification', notification);
    
    return notification;
  }

  async getMyNotifications(userId: string) {
    return this.prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async handleDailyFeeReminders() {
    this.logger.debug('Running CRON: Daily Fee Reminders');
    // Logic to find pending fees and create notifications would go here
  }
}
