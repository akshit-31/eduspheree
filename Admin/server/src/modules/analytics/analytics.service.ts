import { Injectable, Inject } from '@nestjs/common';
import { PrismaService } from '../../config/prisma/prisma.module';
import {
  SchoolDeploymentStatus,
  SubscriptionStatus,
  PaymentStatus,
} from '@prisma/client';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import type { Cache } from 'cache-manager';

@Injectable()
export class AnalyticsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CACHE_MANAGER) private readonly cacheManager: Cache,
  ) {}

  async getDashboardStats() {
    const cacheKey = 'analytics:dashboard';
    const cachedStats = await this.cacheManager.get(cacheKey);

    if (cachedStats) {
      return cachedStats;
    }

    const totalSchools = await this.prisma.school.count();
    const activeSchools = await this.prisma.school.count({ where: { deploymentStatus: SchoolDeploymentStatus.ACTIVE } });
    const totalSubscriptions = await this.prisma.subscription.count();
    const activeSubscriptions = await this.prisma.subscription.count({ where: { status: SubscriptionStatus.ACTIVE } });
    const totalRevenueData = await this.prisma.payment.aggregate({
      where: { status: PaymentStatus.SUCCESS },
      _sum: { amount: true },
    });

    // Monthly revenue chart data
    let monthlyRevenue: Array<{ month: string; revenue: number }> = [];
    try {
      const rawRevenue = await this.prisma.$queryRaw<
        Array<{ month: Date; total: number }>
      >`
        SELECT 
          DATE_TRUNC('month', "paidAt") as month, 
          SUM("amount") as total 
        FROM "Payment" 
        WHERE "status" = 'SUCCESS' 
          AND "paidAt" >= CURRENT_DATE - INTERVAL '1 year'
        GROUP BY DATE_TRUNC('month', "paidAt") 
        ORDER BY month DESC
      `;
      monthlyRevenue = rawRevenue
        .map((r: { month: Date; total: number }) => ({
          month: r.month.toISOString().substring(0, 7),
          revenue: Number(r.total),
        }))
        .reverse();
    } catch {
      // If no payment records exist yet, return empty
    }

    // Recent schools for dashboard table
    const recentSchools = await this.prisma.school.findMany({
      take: 5,
      orderBy: { createdAt: 'desc' },
      include: { subscription: true },
    });

    // Subscription distribution by plan type
    let subscriptionDistribution: Array<{ plan: string; count: number }> = [];
    try {
      const rawDistribution = await this.prisma.subscription.groupBy({
        by: ['planType'],
        _count: { id: true },
      });
      subscriptionDistribution = rawDistribution.map((r: any) => ({
        plan: r.planType,
        count: r._count.id,
      }));
    } catch {
      // Graceful fallback
    }

    // Schools growth over last 6 months
    let schoolsGrowth: Array<{ month: string; count: number }> = [];
    try {
      const rawGrowth = await this.prisma.$queryRaw<
        Array<{ month: Date; count: bigint }>
      >`
        SELECT 
          DATE_TRUNC('month', "createdAt") as month, 
          COUNT(*) as count
        FROM "School" 
        WHERE "createdAt" >= CURRENT_DATE - INTERVAL '6 months'
        GROUP BY DATE_TRUNC('month', "createdAt") 
        ORDER BY month ASC
      `;
      schoolsGrowth = rawGrowth.map((r: { month: Date; count: bigint }) => ({
        month: r.month.toISOString().substring(0, 7),
        count: Number(r.count),
      }));
    } catch {
      // Graceful fallback
    }

    const result = {
      overview: {
        totalSchools,
        activeSchools,
        totalSubscriptions,
        activeSubscriptions,
        totalRevenue: totalRevenueData._sum.amount ?? 0,
      },
      monthlyRevenue,
      recentSchools,
      subscriptionDistribution,
      schoolsGrowth,
    };

    // Cache the result for 30 seconds
    await this.cacheManager.set(cacheKey, result, 30000);

    return result;
  }
}
