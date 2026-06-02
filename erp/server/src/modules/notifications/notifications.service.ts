import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../config/database/prisma.service';
import { Cron, CronExpression } from '@nestjs/schedule';
import { EventsGateway } from '../socket/events.gateway';
import { PushNotificationService } from './push.service';
import { NotificationType } from '@prisma/client';

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private prisma: PrismaService,
    private eventsGateway: EventsGateway,
    private pushService: PushNotificationService,
  ) {}

  /**
   * Core method: create a DB notification + emit socket + send push.
   * All other modules should call this to trigger notifications.
   */
  async createNotification(data: {
    userId: string;
    title: string;
    message: string;
    type: string;
    entityType?: string;
    entityId?: string;
  }) {
    const settings = await this.getUserSettings(data.userId);

    const notification = await this.prisma.notification.create({
      data: {
        userId: data.userId,
        title: data.title,
        message: data.message,
        type: data.type as NotificationType,
        entityType: data.entityType,
        entityId: data.entityId,
      },
    });

    // 1. Real-time socket push (in-app)
    if (settings.inAppEnabled) {
      this.eventsGateway.notifyUser(data.userId, 'new_notification', notification);
    }

    // 2. Browser Web Push (even when tab is closed)
    if (settings.pushEnabled) {
      this.pushService
        .sendToUser(data.userId, {
          title: data.title,
          body: data.message,
          url: '/dashboard/notifications',
          tag: `notif-${notification.id}`,
        })
        .catch((err) =>
          this.logger.warn(`Web push failed for user ${data.userId}: ${err.message}`),
        );
    }

    return notification;
  }

  async getMyNotifications(userId: string) {
    return this.prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  async markAsRead(id: string, userId: string) {
    const notification = await this.prisma.notification.findFirst({
      where: { id, userId },
    });
    if (!notification) throw new NotFoundException('Notification not found');

    return this.prisma.notification.update({
      where: { id },
      data: { isRead: true, readAt: new Date() },
    });
  }

  async markAllAsRead(userId: string) {
    return this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true, readAt: new Date() },
    });
  }

  async deleteNotification(id: string, userId: string) {
    const notification = await this.prisma.notification.findFirst({
      where: { id, userId },
    });
    if (!notification) throw new NotFoundException('Notification not found');
    return this.prisma.notification.delete({ where: { id } });
  }

  // ─── Settings ──────────────────────────────────────────────────────────────

  async getGlobalSettings() {
    let settings = await this.prisma.notificationSettings.findFirst();
    if (!settings) {
      settings = await this.prisma.notificationSettings.create({
        data: {
          attendanceNotificationTime: '10:30',
          attendanceNotifEnabled: true,
          homeworkNotifEnabled: false,
          feeReminderEnabled: true,
          announcementEnabled: true,
        },
      });
    }
    return settings;
  }

  async updateGlobalSettings(data: any) {
    let settings = await this.prisma.notificationSettings.findFirst();
    if (!settings) {
      return this.prisma.notificationSettings.create({ data });
    }
    return this.prisma.notificationSettings.update({
      where: { id: settings.id },
      data,
    });
  }

  async getUserSettings(userId: string) {
    let settings = await this.prisma.userNotificationSettings.findUnique({
      where: { userId },
    });

    if (!settings) {
      settings = await this.prisma.userNotificationSettings.create({
        data: { userId },
      });
    }

    return settings;
  }

  async updateUserSettings(userId: string, data: any) {
    return this.prisma.userNotificationSettings.upsert({
      where: { userId },
      create: { userId, ...data },
      update: data,
    });
  }

  // ─── CRON Jobs ─────────────────────────────────────────────────────────────

  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async handleDailyFeeReminders() {
    this.logger.debug('Running CRON: Daily Fee Reminders');
    try {
      // Find students with pending fees (overdue)
      const overdueLedgers = await this.prisma.studentFeeLedger.findMany({
        where: {
          status: 'PENDING',
          totalPending: { gt: 0 },
        },
        include: {
          student: {
            include: { user: true },
          },
        },
        take: 500,
      });

      for (const ledger of overdueLedgers) {
        const { student } = ledger;
        if (!student?.userId) continue;

        await this.createNotification({
          userId: student.userId,
          title: 'Fee Payment Reminder',
          message: `You have a pending fee of ₹${ledger.totalPending.toFixed(0)}. Please clear it at the earliest.`,
          type: 'FEE_REMINDER',
          entityType: 'StudentFeeLedger',
          entityId: ledger.id,
        });
      }

      this.logger.log(`Fee reminders sent for ${overdueLedgers.length} students`);
    } catch (err) {
      this.logger.error(`Fee reminder CRON failed: ${err.message}`);
    }
  }

  @Cron(CronExpression.EVERY_WEEK)
  async cleanupOldNotifications() {
    this.logger.debug('Running CRON: Cleanup old read notifications (>90 days)');
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 90);
    const { count } = await this.prisma.notification.deleteMany({
      where: { isRead: true, createdAt: { lt: cutoff } },
    });
    this.logger.log(`Cleaned up ${count} old notifications`);
  }

  // ─── Templates CRUD ─────────────────────────────────────────────────────────

  async getTemplates() {
    return this.prisma.notificationTemplate.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async createTemplate(userId: string, data: any) {
    return this.prisma.notificationTemplate.create({
      data: {
        templateName: data.templateName,
        templateType: data.templateType,
        messageBody: data.messageBody,
        variables: data.variables || [],
        createdBy: userId,
      },
    });
  }

  async updateTemplate(id: string, data: any) {
    return this.prisma.notificationTemplate.update({
      where: { id },
      data: {
        templateName: data.templateName,
        templateType: data.templateType,
        messageBody: data.messageBody,
        variables: data.variables || [],
      },
    });
  }

  async deleteTemplate(id: string) {
    return this.prisma.notificationTemplate.delete({ where: { id } });
  }

  // ─── Bulk Send ──────────────────────────────────────────────────────────────

  async bulkSend(userId: string, dto: any) {
    const { target, message, notifType, scheduledAt, classId, sectionId, studentId } = dto;
    const scheduledDate = scheduledAt ? new Date(scheduledAt) : new Date();

    // Build list of students based on target
    let whereClause: any = {};
    if (target === 'CLASS' && classId) {
      whereClause = { classId };
    } else if (target === 'SECTION' && sectionId) {
      whereClause = { sectionId };
    } else if (target === 'INDIVIDUAL' && studentId) {
      whereClause = { id: studentId };
    }
    // For ALL_STUDENTS, whereClause stays empty (get all)

    const students = await this.prisma.student.findMany({
      where: whereClause,
      include: { user: true },
      take: 500,
    });

    let queued = 0;
    for (const student of students) {
      const phone = student.user?.phone || (student as any).parentPhone || (student as any).fatherPhone;
      if (!phone) continue;

      await this.prisma.notificationQueue.create({
        data: {
          recipientType: 'STUDENT_PARENT',
          recipientId: student.id,
          phoneNumber: phone,
          message,
          notifType: notifType || 'CUSTOM',
          scheduledAt: scheduledDate,
          status: 'PENDING',
        },
      });
      queued++;
    }

    this.logger.log(`Bulk send: queued ${queued} messages for target=${target}`);
    return { queued };
  }

  // ─── Queue Management ───────────────────────────────────────────────────────

  async getQueue() {
    const [queue, total] = await Promise.all([
      this.prisma.notificationQueue.findMany({
        orderBy: { scheduledAt: 'desc' },
        take: 50,
      }),
      this.prisma.notificationQueue.count(),
    ]);
    return { queue, total };
  }

  async retryFailed() {
    const result = await this.prisma.notificationQueue.updateMany({
      where: { status: 'FAILED' },
      data: { status: 'PENDING', failureReason: null },
    });
    return result.count;
  }
}
