import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../config/database/prisma.service';
import { AttendeeType, SlotStatus } from '@prisma/client';

@Injectable()
export class AttendanceRepository {
  constructor(private prisma: PrismaService) {}

  async markAttendance(data: any) {
    // If id or unique fields match, we should update, else create.
    // Unique check based on date, attendeeType and studentId/teacherId/staffId
    const where: any = {};
    if (data.studentId) {
      where.date_attendeeType_studentId_slotId = {
        date: data.date,
        attendeeType: data.attendeeType,
        studentId: data.studentId,
        slotId: data.slotId || '',
      };
    } else if (data.teacherId) {
      where.date_attendeeType_teacherId_slotId = {
        date: data.date,
        attendeeType: data.attendeeType,
        teacherId: data.teacherId,
        slotId: data.slotId || '',
      };
    } else if (data.staffId) {
      where.date_attendeeType_staffId_slotId = {
        date: data.date,
        attendeeType: data.attendeeType,
        staffId: data.staffId,
        slotId: data.slotId || '',
      };
    }

    const existing = await this.prisma.attendanceRecord.findFirst({
      where: {
        date: data.date,
        attendeeType: data.attendeeType,
        studentId: data.studentId || null,
        teacherId: data.teacherId || null,
        staffId: data.staffId || null,
        slotId: data.slotId || null,
      },
    });

    if (existing) {
      return this.prisma.attendanceRecord.update({
        where: { id: existing.id },
        data,
      });
    }

    return this.prisma.attendanceRecord.create({ data });
  }

  async getAttendanceRecords(filters: any) {
    return this.prisma.attendanceRecord.findMany({
      where: filters,
      include: {
        student: { select: { user: { select: { firstName: true, lastName: true } } } },
        teacher: { select: { user: { select: { firstName: true, lastName: true } } } },
        staff: { select: { user: { select: { firstName: true, lastName: true } } } },
      },
    });
  }

  // Slots
  async createSlot(data: any) {
    // Upsert to handle unique constraint
    const existing = await this.prisma.attendanceSlot.findFirst({
      where: {
        date: data.date,
        attendeeType: data.attendeeType,
        classId: data.classId || null,
        sectionId: data.sectionId || null,
        subjectId: data.subjectId || null,
      },
    });

    if (existing) return existing;

    return this.prisma.attendanceSlot.create({
      data: {
        date: data.date,
        attendeeType: data.attendeeType,
        classId: data.classId || null,
        sectionId: data.sectionId || null,
        subjectId: data.subjectId || null,
        createdBy: data.createdBy,
        status: SlotStatus.OPEN,
      },
    });
  }

  async getSlots(filters: any) {
    return this.prisma.attendanceSlot.findMany({
      where: filters,
      include: {
        class: true,
        section: true,
        subject: true,
        _count: {
          select: { records: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getSlotById(id: string) {
    return this.prisma.attendanceSlot.findUnique({
      where: { id },
      include: {
        class: true,
        section: true,
        subject: true,
        records: true,
      },
    });
  }

  async deleteSlot(id: string) {
    return this.prisma.attendanceSlot.delete({
      where: { id },
    });
  }

  async updateSlotStatus(id: string, status: SlotStatus) {
    return this.prisma.attendanceSlot.update({
      where: { id },
      data: {
        status,
        closedAt: status === SlotStatus.COMPLETED ? new Date() : null,
      },
    });
  }
}
