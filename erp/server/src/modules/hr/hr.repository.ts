import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../config/database/prisma.service';
import { EmployeeStatus, ServiceRequestType } from '@prisma/client';

@Injectable()
export class HrRepository {
  constructor(private prisma: PrismaService) {}

  async getAllEmployees(params: any = {}) {
    const search = params.search || '';
    const type = params.type || '';
    const status = params.status || '';

    const where: any = {
      role: {
        notIn: ['STUDENT', 'PARENT'],
      },
    };

    if (search) {
      where.OR = [
        { firstName: { contains: search, mode: 'insensitive' } },
        { lastName: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (type) {
      if (type === 'TEACHER') {
        where.role = 'TEACHER';
      } else {
        where.role = {
          notIn: ['TEACHER', 'STUDENT', 'PARENT'],
        };
      }
    }

    if (status) {
      where.isActive = status === 'ACTIVE';
    }

    const employees = await this.prisma.user.findMany({
      where,
      include: {
        teacher: {
          include: {
            assignedScanner: true,
          },
        },
        staff: {
          include: {
            assignedScanner: true,
          },
        },
        salaryStructure: true,
      },
      orderBy: [
        { firstName: 'asc' },
        { lastName: 'asc' },
      ],
    });

    return {
      employees,
      pagination: {
        total: employees.length,
      },
    };
  }

  async getEmployeeById(id: string) {
    const employee = await this.prisma.user.findUnique({
      where: { id },
      include: {
        teacher: {
          include: {
            assignedScanner: true,
          },
        },
        staff: {
          include: {
            assignedScanner: true,
          },
        },
        salaryStructure: true,
      },
    });
    if (!employee) throw new NotFoundException('Employee not found');
    return employee;
  }

  async createEmployee(dto: any) {
    const { email, password, firstName, lastName, phone, role, joiningDate, ...extra } = dto;

    const user = await this.prisma.user.create({
      data: {
        email,
        password: password || '$2b$10$wK1eK8d5/Uo5fB8VwV6h.eeLzIabDlzY7U/d5t1T5cW7Jp6H2J12y', // default 'School123!'
        firstName,
        lastName,
        phone,
        role: role as any,
        roles: [role as any],
        isActive: true,
      },
    });

    const join = joiningDate ? new Date(joiningDate) : new Date();

    if (role === 'TEACHER') {
      const count = await this.prisma.teacher.count();
      const employeeId = `TCH-${1000 + count + 1}`;
      await this.prisma.teacher.create({
        data: {
          userId: user.id,
          employeeId,
          joiningDate: join,
          qualification: extra.qualification || 'B.Ed',
          experience: extra.experience ? parseInt(extra.experience, 10) : 0,
          specialization: extra.specialization || extra.department,
          assignedScannerId: extra.assignedScannerId || null,
        },
      });
    } else {
      const count = await this.prisma.staff.count();
      const employeeId = `STF-${1000 + count + 1}`;
      await this.prisma.staff.create({
        data: {
          userId: user.id,
          employeeId,
          joiningDate: join,
          designation: extra.designation || role,
          department: extra.department || 'General',
          assignedScannerId: extra.assignedScannerId || null,
        },
      });
    }

    return this.getEmployeeById(user.id);
  }

  async updateEmployee(id: string, dto: any) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: { teacher: true, staff: true },
    });

    if (!user) throw new NotFoundException('Employee not found');

    const { firstName, lastName, phone, role, joiningDate, ...extra } = dto;

    await this.prisma.user.update({
      where: { id },
      data: {
        firstName: firstName || user.firstName,
        lastName: lastName || user.lastName,
        phone: phone || user.phone,
      },
    });

    const join = joiningDate ? new Date(joiningDate) : undefined;

    if (user.teacher) {
      await this.prisma.teacher.update({
        where: { id: user.teacher.id },
        data: {
          joiningDate: join,
          qualification: extra.qualification,
          experience: extra.experience ? parseInt(extra.experience, 10) : undefined,
          specialization: extra.specialization || extra.department,
          assignedScannerId: extra.assignedScannerId || null,
        },
      });
    } else if (user.staff) {
      await this.prisma.staff.update({
        where: { id: user.staff.id },
        data: {
          joiningDate: join,
          designation: extra.designation,
          department: extra.department,
          assignedScannerId: extra.assignedScannerId || null,
        },
      });
    }

    return this.getEmployeeById(id);
  }

  async toggleStatus(id: string, isActive: boolean, status?: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: { teacher: true, staff: true },
    });

    if (!user) throw new NotFoundException('Employee not found');

    const updatedUser = await this.prisma.user.update({
      where: { id },
      data: { isActive },
    });

    const empStatus = status || (isActive ? 'ACTIVE' : 'INACTIVE');

    if (user.teacher) {
      await this.prisma.teacher.update({
        where: { id: user.teacher.id },
        data: { status: empStatus as any },
      });
    } else if (user.staff) {
      await this.prisma.staff.update({
        where: { id: user.staff.id },
        data: { status: empStatus as any },
      });
    }

    return updatedUser;
  }

  // Leaves
  async getMyLeaveBalances(employeeId: string, academicYearId?: string) {
    const where: any = { employeeId };
    if (academicYearId) {
      where.academicYearId = academicYearId;
    }
    return this.prisma.leaveBalance.findMany({
      where,
      include: { academicYear: true },
    });
  }

  async requestLeave(employeeId: string, dto: any) {
    // Leave requests are represented as ServiceRequests of type LEAVE
    const count = await this.prisma.serviceRequest.count();
    const requestNumber = `REQ-LV-${1000 + count + 1}`;

    return this.prisma.serviceRequest.create({
      data: {
        requestNumber,
        requesterId: employeeId,
        type: ServiceRequestType.LEAVE,
        subject: `Leave Request: ${dto.leaveType}`,
        description: dto.reason || 'No reason provided',
        startDate: dto.startDate ? new Date(dto.startDate) : null,
        endDate: dto.endDate ? new Date(dto.endDate) : null,
        attachmentUrl: dto.attachmentUrl || null,
        metadata: dto.metadata ? JSON.stringify(dto.metadata) : null,
      },
    });
  }

  async initializeLeaves(employeeId: string, academicYearId: string) {
    const leaveTypes: any[] = ['CASUAL', 'SICK', 'MATERNITY', 'PATERNITY', 'EARNED'];
    const balances = [];

    for (const lt of leaveTypes) {
      const balance = await this.prisma.leaveBalance.upsert({
        where: {
          employeeId_leaveType_academicYearId: {
            employeeId,
            leaveType: lt,
            academicYearId,
          },
        },
        update: {},
        create: {
          employeeId,
          leaveType: lt,
          total: lt === 'SICK' ? 12 : lt === 'CASUAL' ? 10 : 15,
          academicYearId,
        },
      });
      balances.push(balance);
    }
    return balances;
  }

  async processLeave(id: string, status: string, remarks?: string, reviewerId?: string) {
    return this.prisma.serviceRequest.update({
      where: { id },
      data: {
        status: status as any,
        reviewerRemarks: remarks,
        reviewerId,
        reviewedAt: new Date(),
      },
    });
  }

  // Reviews
  async createReview(dto: any, reviewerId: string) {
    return this.prisma.performanceReview.create({
      data: {
        employeeId: dto.employeeId,
        reviewerId,
        periodStart: new Date(dto.periodStart || new Date()),
        periodEnd: new Date(dto.periodEnd || new Date()),
        ratings: dto.ratings || {},
        strengths: dto.strengths || '',
        improvements: dto.improvements || '',
        comments: dto.comments || '',
        status: 'SUBMITTED',
      },
    });
  }

  async getEmployeeReviews(employeeId: string) {
    return this.prisma.performanceReview.findMany({
      where: { employeeId },
      include: {
        reviewer: {
          select: { firstName: true, lastName: true },
        },
      },
    });
  }

  async acknowledgeReview(id: string) {
    return this.prisma.performanceReview.update({
      where: { id },
      data: {
        status: 'ACKNOWLEDGED',
      },
    });
  }
}
