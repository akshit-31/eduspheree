import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../config/database/prisma.service';

@Injectable()
export class TimetableRepository {
  constructor(private prisma: PrismaService) {}

  async createTimetable(data: any) {
    return this.prisma.timetable.create({ data });
  }

  async getTimetableByClass(classId: string) {
    return this.prisma.timetable.findFirst({
      where: { classId, isActive: true },
      include: {
        slots: {
          include: {
            subject: true,
            teacher: { include: { user: { select: { firstName: true, lastName: true } } } },
            room: true,
          },
          orderBy: [{ dayOfWeek: 'asc' }, { period: 'asc' }],
        },
      },
    });
  }

  async addSlot(timetableId: string, slotData: any) {
    return this.prisma.timetableSlot.create({
      data: {
        ...slotData,
        timetableId,
      },
    });
  }
}
