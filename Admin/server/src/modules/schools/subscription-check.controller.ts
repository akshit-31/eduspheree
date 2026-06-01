import { Controller, Get, Query, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../config/prisma/prisma.module';
import { SubscriptionStatus } from '@prisma/client';

@Controller('subscription-check')
export class SubscriptionCheckController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async checkSubscription(@Query('databaseUrl') databaseUrl: string) {
    if (!databaseUrl) {
      throw new NotFoundException('Database URL is required');
    }

    const school = await this.prisma.school.findFirst({
      where: { databaseUrl },
      include: { subscription: true },
    });

    if (!school) {
      throw new NotFoundException('School not found for this database URL');
    }

    const sub = school.subscription;
    
    if (!sub) {
      return {
        active: false,
        daysRemaining: 0,
        status: 'NONE',
        message: 'No subscription found',
      };
    }

    const now = new Date();
    const daysRemaining = Math.ceil((sub.endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    const active = sub.status === SubscriptionStatus.ACTIVE || sub.status === SubscriptionStatus.TRIAL;

    return {
      active,
      daysRemaining,
      status: sub.status,
      expiresAt: sub.endDate,
      message: active ? 'Subscription is active' : 'Subscription is inactive or expired',
    };
  }
}
