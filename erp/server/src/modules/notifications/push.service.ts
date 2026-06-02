import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../../config/database/prisma.service';
import { PushSubscriptionDto } from './dto/push-subscription.dto';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const webpush = require('web-push');

@Injectable()
export class PushNotificationService {
  private readonly logger = new Logger(PushNotificationService.name);
  private readonly isEnabled: boolean;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {
    const publicKey = config.get<string>('VAPID_PUBLIC_KEY');
    const privateKey = config.get<string>('VAPID_PRIVATE_KEY');
    const email = config.get<string>('VAPID_EMAIL') || 'mailto:admin@edusphere.app';

    if (publicKey && privateKey) {
      webpush.setVapidDetails(email, publicKey, privateKey);
      this.isEnabled = true;
      this.logger.log('Web Push (VAPID) initialized ✓');
    } else {
      this.isEnabled = false;
      this.logger.warn('VAPID keys not configured — push notifications disabled');
    }
  }

  getPublicKey(): string | null {
    return this.config.get<string>('VAPID_PUBLIC_KEY') || null;
  }

  async subscribe(userId: string, dto: PushSubscriptionDto) {
    return this.prisma.pushSubscription.upsert({
      where: { endpoint: dto.endpoint },
      create: {
        userId,
        endpoint: dto.endpoint,
        p256dh: dto.p256dh,
        auth: dto.auth,
        userAgent: dto.userAgent,
      },
      update: {
        userId,
        p256dh: dto.p256dh,
        auth: dto.auth,
        userAgent: dto.userAgent,
      },
    });
  }

  async unsubscribe(userId: string, endpoint: string) {
    return this.prisma.pushSubscription.deleteMany({
      where: { userId, endpoint },
    });
  }

  async sendToUser(
    userId: string,
    payload: { title: string; body: string; icon?: string; url?: string; tag?: string },
  ) {
    if (!this.isEnabled) return;

    const subs = await this.prisma.pushSubscription.findMany({ where: { userId } });
    if (!subs.length) return;

    const pushPayload = JSON.stringify({
      title: payload.title,
      body: payload.body,
      icon: payload.icon || '/school-logo.png',
      badge: '/school-logo.png',
      url: payload.url || '/dashboard',
      tag: payload.tag || 'edusphere-notification',
    });

    await Promise.allSettled(
      subs.map(async (sub) => {
        try {
          await webpush.sendNotification(
            { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
            pushPayload,
          );
        } catch (err: any) {
          if (err.statusCode === 410 || err.statusCode === 404) {
            // Subscription expired — remove it
            await this.prisma.pushSubscription.deleteMany({ where: { endpoint: sub.endpoint } });
            this.logger.debug(`Removed expired push subscription for user ${userId}`);
          } else {
            this.logger.warn(`Push send failed for user ${userId}: ${err.message}`);
          }
        }
      }),
    );
  }

  async sendBroadcast(payload: { title: string; body: string; icon?: string; url?: string }) {
    if (!this.isEnabled) return { sent: 0, failed: 0 };

    const subs = await this.prisma.pushSubscription.findMany();
    const pushPayload = JSON.stringify({ ...payload, icon: payload.icon || '/school-logo.png', badge: '/school-logo.png' });

    let sent = 0;
    let failed = 0;
    const BATCH = 100;

    for (let i = 0; i < subs.length; i += BATCH) {
      const batch = subs.slice(i, i + BATCH);
      const results = await Promise.allSettled(
        batch.map(async (sub) => {
          try {
            await webpush.sendNotification(
              { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
              pushPayload,
            );
            sent++;
          } catch (err: any) {
            failed++;
            if (err.statusCode === 410 || err.statusCode === 404) {
              await this.prisma.pushSubscription.deleteMany({ where: { endpoint: sub.endpoint } });
            }
          }
        }),
      );
      this.logger.debug(`Push batch ${i / BATCH + 1}: ${results.length} processed`);
    }

    return { sent, failed, total: subs.length };
  }

  async getSubscriptionCount(userId: string) {
    return this.prisma.pushSubscription.count({ where: { userId } });
  }

  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async cleanupStaleSubscriptions() {
    this.logger.debug('Running CRON: Cleaning up stale push subscriptions...');
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

    const result = await this.prisma.pushSubscription.deleteMany({
      where: {
        updatedAt: {
          lt: sixMonthsAgo,
        },
      },
    });

    if (result.count > 0) {
      this.logger.log(`Cleaned up ${result.count} stale push subscriptions.`);
    }
  }
}
