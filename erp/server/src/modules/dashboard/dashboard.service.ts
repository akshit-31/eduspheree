import { Injectable, Inject } from '@nestjs/common';
import { PrismaService } from '../../config/database/prisma.service';
import { RedisService } from '../../config/redis/redis.service';

@Injectable()
export class DashboardService {
  constructor(
    private prisma: PrismaService,
    private redis: RedisService,
  ) {}

  async getStats() {
    const cacheKey = 'dashboard:stats';
    const cachedStats = await this.redis.get(cacheKey);
    if (cachedStats) return JSON.parse(cachedStats);

    const [totalStudents, totalTeachers, totalClasses] = await Promise.all([
      this.prisma.student.count({ where: { status: 'ACTIVE' } }),
      this.prisma.teacher.count({ where: { status: 'ACTIVE' } }),
      this.prisma.class.count(),
    ]);

    const stats = {
      totalStudents,
      totalTeachers,
      totalClasses,
      attendanceToday: 95, // Replace with real computation
      feesCollected: 500000,
      studentsChange: 5,
      teachersChange: 2,
      attendanceChange: 1.5,
      feesChange: 10,
    };

    await this.redis.set(cacheKey, JSON.stringify(stats), 60);
    return stats;
  }

  async getRecentActivities(limit: number) {
    // In a real app, you'd fetch from an AuditLog or Activity table
    return [
      { id: '1', type: 'STUDENT_REGISTERED', description: 'New student John Doe admitted', time: '10 mins ago' },
      { id: '2', type: 'FEE_PAYMENT', description: 'Fee collected for Grade 10', time: '1 hour ago' },
    ];
  }

  async getUpcomingExams(limit: number) {
    const exams = await this.prisma.exam.findMany({
      where: { startDate: { gte: new Date() } },
      orderBy: { startDate: 'asc' },
      take: limit || 5,
      include: { class: true },
    });
    return exams.map(e => ({
      id: e.id,
      name: e.name,
      class: e.class.name,
      date: e.startDate.toISOString(),
      subject: 'Multiple',
    }));
  }

  async getFeeCollectionSummary() {
    return {
      totalExpected: 1000000,
      collected: 850000,
      pending: 150000,
      collectionRate: 85,
    };
  }

  async getAccountantStats() {
    return {
      summary: { todayCollection: 25000, yearCollection: 850000, pendingAmount: 150000, txToday: 12 },
      todayTransactions: [],
      defaulters: [],
    };
  }
}
