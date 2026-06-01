import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { AttendanceRepository } from './attendance.repository';
import { ScannersService } from '../scanners/scanners.service';
import { PrismaService } from '../../config/database/prisma.service';
import { AttendeeType, SlotStatus } from '@prisma/client';

@Injectable()
export class AttendanceService {
  constructor(
    private attendanceRepo: AttendanceRepository,
    private scannersService: ScannersService,
    private prisma: PrismaService,
  ) {}

  async markManualAttendance(dto: any, markedById: string) {
    const data = {
      ...dto,
      markedById,
      date: new Date(dto.date),
    };
    return this.attendanceRepo.markAttendance(data);
  }

  async processScanAttendance(dto: any) {
    // 1. Validate scanner geofence if location provided
    if (dto.scannerId) {
      await this.scannersService.validateScanLocation(dto.scannerId, dto.lat, dto.lng);
    }

    // 2. Mark attendance
    const data = {
      studentId: dto.studentId,
      teacherId: dto.teacherId,
      status: 'PRESENT',
      scannedByQR: dto.scannedByQR || false,
      scannedByRFID: dto.scannedByRFID || false,
      date: new Date(),
      markedBy: null, // system generated via scanner
    };
    
    return this.attendanceRepo.markAttendance(data);
  }

  async getAttendanceRecords(filters: any) {
    return this.attendanceRepo.getAttendanceRecords(filters);
  }

  async getRecordsByDate(params: any) {
    const { date, attendeeType, classId, sectionId } = params;
    const targetDate = date ? new Date(date) : new Date();
    targetDate.setHours(0, 0, 0, 0);

    const where: any = {
      date: targetDate,
    };

    if (attendeeType) {
      where.attendeeType = attendeeType;
    }

    if (classId || sectionId) {
      where.student = {
        classId: classId || undefined,
        sectionId: sectionId || undefined,
      };
    }

    const records = await this.prisma.attendanceRecord.findMany({
      where,
      include: {
        student: {
          select: {
            id: true,
            rollNumber: true,
            user: { select: { firstName: true, lastName: true, email: true } },
          },
        },
        teacher: {
          select: {
            id: true,
            employeeId: true,
            user: { select: { firstName: true, lastName: true, email: true } },
          },
        },
        staff: {
          select: {
            id: true,
            employeeId: true,
            user: { select: { firstName: true, lastName: true, email: true } },
          },
        },
      },
    });

    // Wrap elements with an 'attendance' field to support legacy frontend expectation
    const formattedRecords = records.map(r => ({
      ...r,
      attendance: r,
    }));

    const isMarked = records.length > 0;
    const present = records.filter(r => r.status === 'PRESENT').length;

    return {
      attendance: formattedRecords,
      isMarked,
      stats: {
        total: records.length,
        marked: records.length,
        present,
        absent: records.length - present,
      },
    };
  }

  async getAnalytics(params: any = {}) {
    const { classId, sectionId, startDate, endDate } = params;
    const where: any = {};

    if (classId || sectionId) {
      where.student = {
        classId: classId || undefined,
        sectionId: sectionId || undefined,
      };
    }

    if (startDate && endDate) {
      where.date = {
        gte: new Date(startDate),
        lte: new Date(endDate),
      };
    }

    const records = await this.prisma.attendanceRecord.findMany({
      where,
      select: {
        date: true,
        status: true,
      },
    });

    // Group by date to calculate daily percentages
    const dateMap = new Map<string, { present: number; total: number }>();
    records.forEach(r => {
      const dStr = r.date.toISOString().split('T')[0];
      const val = dateMap.get(dStr) || { present: 0, total: 0 };
      val.total += 1;
      if (r.status === 'PRESENT' || r.status === 'LATE') {
        val.present += 1;
      }
      dateMap.set(dStr, val);
    });

    const dailyBreakdown = Array.from(dateMap.entries()).map(([date, val]) => ({
      date,
      percentage: val.total ? Math.round((val.present / val.total) * 100) : 0,
      present: val.present,
      total: val.total,
    })).sort((a, b) => a.date.localeCompare(b.date));

    const total = records.length;
    const present = records.filter(r => r.status === 'PRESENT').length;
    const absent = records.filter(r => r.status === 'ABSENT').length;
    const late = records.filter(r => r.status === 'LATE').length;

    return {
      summary: {
        total,
        present,
        absent,
        late,
        attendanceRate: total ? Math.round((present / total) * 100) : 0,
      },
      dailyBreakdown,
    };
  }

  async getMyAttendance(userId: string, role: string) {
    const filters: any = {};
    if (role === 'STUDENT') filters.student = { userId };
    else if (role === 'TEACHER') filters.teacher = { userId };
    else filters.staff = { userId };

    return this.attendanceRepo.getAttendanceRecords(filters);
  }

  async getReport(filters: any) {
    return this.attendanceRepo.getAttendanceRecords(filters);
  }

  async markBulkAttendance(dto: any, markedById: string) {
    const { records, date } = dto;
    const targetDate = new Date(date || new Date());
    targetDate.setHours(0, 0, 0, 0);

    const ops = records.map((r: any) => {
      const data = {
        ...r,
        markedById,
        date: targetDate,
      };
      return this.attendanceRepo.markAttendance(data);
    });

    await Promise.all(ops);
    return { success: true, count: ops.length };
  }

  // Slots
  async createSlot(dto: any, createdBy: string) {
    const targetDate = dto.date ? new Date(dto.date) : new Date();
    targetDate.setHours(0, 0, 0, 0);

    return this.attendanceRepo.createSlot({
      date: targetDate,
      attendeeType: dto.attendeeType,
      classId: dto.classId,
      sectionId: dto.sectionId,
      subjectId: dto.subjectId,
      createdBy,
    });
  }

  async getSlots(filters: any) {
    const where: any = {};
    if (filters.date) {
      const targetDate = new Date(filters.date);
      targetDate.setHours(0, 0, 0, 0);
      where.date = targetDate;
    }
    if (filters.attendeeType) {
      where.attendeeType = filters.attendeeType;
    }
    if (filters.classId) {
      where.classId = filters.classId;
    }
    if (filters.sectionId) {
      where.sectionId = filters.sectionId;
    }

    const slots = await this.attendanceRepo.getSlots(where);
    return { slots };
  }

  async getSlotDetails(id: string) {
    const slot = await this.attendanceRepo.getSlotById(id);
    if (!slot) throw new NotFoundException('Slot not found');

    let entities: any[] = [];

    if (slot.attendeeType === 'STUDENT') {
      const students = await this.prisma.student.findMany({
        where: {
          currentClassId: slot.classId || undefined,
          sectionId: slot.sectionId || undefined,
          user: { isActive: true },
        },
        include: { user: true },
      }) as any[];
      entities = students.map(s => ({
        id: s.id,
        name: `${s.user.firstName} ${s.user.lastName}`,
        identifier: s.rollNumber || s.admissionNumber || s.id,
      }));
    } else if (slot.attendeeType === 'TEACHER') {
      const teachers = await this.prisma.teacher.findMany({
        where: {
          user: { isActive: true },
        },
        include: { user: true },
      });
      entities = teachers.map(t => ({
        id: t.id,
        name: `${t.user.firstName} ${t.user.lastName}`,
        identifier: t.employeeId || t.id,
      }));
    } else if (slot.attendeeType === 'STAFF') {
      const staff = await this.prisma.staff.findMany({
        where: {
          user: { isActive: true },
        },
        include: { user: true },
      });
      entities = staff.map(s => ({
        id: s.id,
        name: `${s.user.firstName} ${s.user.lastName}`,
        identifier: s.employeeId || s.id,
      }));
    }

    const attendance: Record<string, string> = {};
    slot.records.forEach(r => {
      const entityId = slot.attendeeType === 'STUDENT'
        ? r.studentId
        : slot.attendeeType === 'TEACHER'
        ? r.teacherId
        : r.staffId;
      if (entityId) {
        attendance[entityId] = r.status;
      }
    });

    return {
      ...slot,
      entities,
      attendance,
    };
  }

  async deleteSlot(id: string) {
    return this.attendanceRepo.deleteSlot(id);
  }

  async submitSlotAttendance(id: string, attendanceData: any[]) {
    const slot = await this.attendanceRepo.getSlotById(id);
    if (!slot) throw new NotFoundException('Slot not found');

    const date = new Date(slot.date);
    date.setHours(0, 0, 0, 0);

    const ops = attendanceData.map(async (item) => {
      const data: any = {
        attendeeType: slot.attendeeType,
        date,
        status: item.status,
        slotId: slot.id,
        remarks: item.remarks || '',
      };

      if (slot.attendeeType === 'STUDENT') {
        data.studentId = item.entityId;
      } else if (slot.attendeeType === 'TEACHER') {
        data.teacherId = item.entityId;
      } else if (slot.attendeeType === 'STAFF') {
        data.staffId = item.entityId;
      }

      return this.attendanceRepo.markAttendance(data);
    });

    await Promise.all(ops);
    await this.attendanceRepo.updateSlotStatus(slot.id, SlotStatus.COMPLETED);
    return { success: true };
  }

  async submitStaffAttendance(dto: any) {
    const { date, attendeeType, attendanceData } = dto;
    const targetDate = new Date(date || new Date());
    targetDate.setHours(0, 0, 0, 0);

    // Find or create a default slot for this date & attendeeType
    let slot = await this.prisma.attendanceSlot.findFirst({
      where: {
        date: targetDate,
        attendeeType: attendeeType as AttendeeType,
        classId: null,
        sectionId: null,
        subjectId: null,
      },
    });

    if (!slot) {
      slot = await this.prisma.attendanceSlot.create({
        data: {
          date: targetDate,
          attendeeType: attendeeType as AttendeeType,
          createdBy: 'SYSTEM',
          status: SlotStatus.COMPLETED,
        },
      });
    }

    const ops = attendanceData.map(async (item: any) => {
      // Find corresponding Teacher/Staff ID from User ID
      const user = await this.prisma.user.findUnique({
        where: { id: item.userId },
        include: { teacher: true, staff: true },
      });

      if (!user) return;

      const data: any = {
        attendeeType: attendeeType as AttendeeType,
        date: targetDate,
        status: item.status,
        slotId: slot.id,
        remarks: item.remarks || '',
      };

      if (attendeeType === 'TEACHER' && user.teacher) {
        data.teacherId = user.teacher.id;
      } else if (attendeeType === 'STAFF' && user.staff) {
        data.staffId = user.staff.id;
      } else {
        return; // Ignore invalid pairings
      }

      return this.attendanceRepo.markAttendance(data);
    });

    await Promise.all(ops);
    await this.attendanceRepo.updateSlotStatus(slot.id, SlotStatus.COMPLETED);
    return { success: true };
  }
}
