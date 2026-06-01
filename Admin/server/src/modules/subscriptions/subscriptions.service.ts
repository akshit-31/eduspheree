import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../config/prisma/prisma.module';
import {
  CreateSubscriptionDto,
  UpdateSubscriptionDto,
} from './dto/subscriptions.dto';
import { SubscriptionStatus, SubscriptionPlan } from '@prisma/client';

@Injectable()
export class SubscriptionsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    return this.prisma.subscription.findMany({
      include: {
        school: { select: { id: true, name: true, schoolCode: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  getPlans() {
    return [
      {
        id: SubscriptionPlan.BASIC,
        name: 'Basic',
        pricePerMonth: 0,
        maxStudents: 500,
        maxTeachers: 20,
      },
      {
        id: SubscriptionPlan.PREMIUM,
        name: 'Premium',
        pricePerMonth: 5000,
        maxStudents: 2000,
        maxTeachers: 100,
      },
      {
        id: SubscriptionPlan.ENTERPRISE,
        name: 'Enterprise',
        pricePerMonth: 15000,
        maxStudents: 10000,
        maxTeachers: 500,
      },
    ];
  }

  async findOne(id: string) {
    const subscription = await this.prisma.subscription.findUnique({
      where: { id },
      include: {
        school: true,
        invoices: { orderBy: { createdAt: 'desc' } },
      },
    });

    if (!subscription) throw new NotFoundException('Subscription not found');
    return subscription;
  }

  async create(dto: CreateSubscriptionDto) {
    const existing = await this.prisma.subscription.findUnique({
      where: { schoolId: dto.schoolId },
    });

    if (existing) {
      throw new ConflictException('School already has a subscription');
    }

    // Default next billing date to end date
    return this.prisma.subscription.create({
      data: {
        ...dto,
        startDate: new Date(dto.startDate),
        endDate: new Date(dto.endDate),
        nextBillingDate: new Date(dto.endDate),
      },
    });
  }

  async update(id: string, dto: UpdateSubscriptionDto) {
    const subscription = await this.prisma.subscription.findUnique({
      where: { id },
    });
    if (!subscription) throw new NotFoundException('Subscription not found');

    const updateData: any = { ...dto };
    if (dto.startDate) updateData.startDate = new Date(dto.startDate);
    if (dto.endDate) updateData.endDate = new Date(dto.endDate);

    return this.prisma.subscription.update({
      where: { id },
      data: updateData,
    });
  }

  async cancel(id: string) {
    const subscription = await this.prisma.subscription.findUnique({
      where: { id },
    });
    if (!subscription) throw new NotFoundException('Subscription not found');

    return this.prisma.subscription.update({
      where: { id },
      data: { status: SubscriptionStatus.CANCELLED, autoRenew: false },
    });
  }

  async renew(id: string, newEndDate: string) {
    const subscription = await this.prisma.subscription.findUnique({
      where: { id },
    });
    if (!subscription) throw new NotFoundException('Subscription not found');

    return this.prisma.subscription.update({
      where: { id },
      data: {
        status: SubscriptionStatus.ACTIVE,
        endDate: new Date(newEndDate),
        nextBillingDate: new Date(newEndDate),
      },
    });
  }
}
