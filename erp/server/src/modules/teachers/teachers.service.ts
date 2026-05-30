import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../config/database/prisma.service';

@Injectable()
export class TeachersService {
  constructor(private prisma: PrismaService) {}

  async findAll(params: any) {
    const page = params.page ? parseInt(params.page, 10) : 1;
    const limit = params.limit ? parseInt(params.limit, 10) : 50;
    const skip = (page - 1) * limit;
    const search = params.search || '';

    const where: any = {};

    if (search) {
      where.OR = [
        { employeeId: { contains: search, mode: 'insensitive' } },
        { specialization: { contains: search, mode: 'insensitive' } },
        {
          user: {
            OR: [
              { firstName: { contains: search, mode: 'insensitive' } },
              { lastName: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
              { phone: { contains: search, mode: 'insensitive' } },
            ],
          },
        },
      ];
    }

    if (params.department) {
      where.specialization = { contains: params.department, mode: 'insensitive' };
    }

    const [teachers, total] = await this.prisma.$transaction([
      this.prisma.teacher.findMany({
        where,
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              phone: true,
              avatar: true,
            },
          },
          subjects: {
            include: {
              subject: true,
            },
          },
        },
        skip,
        take: limit,
        orderBy: { employeeId: 'asc' },
      }),
      this.prisma.teacher.count({ where }),
    ]);

    return {
      teachers,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findOne(id: string) {
    const teacher = await this.prisma.teacher.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
            avatar: true,
            gender: true,
            dateOfBirth: true,
            bloodGroup: true,
            address: true,
          },
        },
        subjects: {
          include: {
            subject: true,
          },
        },
      },
    });

    if (!teacher) {
      throw new NotFoundException(`Teacher with ID ${id} not found`);
    }

    return teacher;
  }

  async create(dto: any) {
    // Generate employee ID if not provided
    let employeeId = dto.employeeId;
    if (!employeeId) {
      const count = await this.prisma.teacher.count();
      employeeId = `TCH-${1000 + count + 1}`;
    }

    // First create user
    const user = await this.prisma.user.create({
      data: {
        email: dto.email,
        password: dto.password || '$2b$10$wK1eK8d5/Uo5fB8VwV6h.eeLzIabDlzY7U/d5t1T5cW7Jp6H2J12y', // default hashed password 'School123!'
        firstName: dto.firstName,
        lastName: dto.lastName,
        phone: dto.phone,
        role: 'TEACHER',
        roles: ['TEACHER'],
        isActive: true,
      },
    });

    // Then create teacher
    const teacher = await this.prisma.teacher.create({
      data: {
        userId: user.id,
        employeeId,
        joiningDate: dto.joiningDate ? new Date(dto.joiningDate) : new Date(),
        qualification: dto.qualification || 'B.Ed',
        experience: dto.experience ? parseInt(dto.experience, 10) : 0,
        specialization: dto.specialization || dto.department,
      },
      include: {
        user: true,
      },
    });

    return teacher;
  }

  async update(id: string, dto: any) {
    const teacher = await this.findOne(id);

    const userUpdates: any = {};
    if (dto.firstName) userUpdates.firstName = dto.firstName;
    if (dto.lastName) userUpdates.lastName = dto.lastName;
    if (dto.phone) userUpdates.phone = dto.phone;

    if (Object.keys(userUpdates).length > 0) {
      await this.prisma.user.update({
        where: { id: teacher.userId },
        data: userUpdates,
      });
    }

    const teacherUpdates: any = {};
    if (dto.qualification) teacherUpdates.qualification = dto.qualification;
    if (dto.experience) teacherUpdates.experience = parseInt(dto.experience, 10);
    if (dto.specialization || dto.department) {
      teacherUpdates.specialization = dto.specialization || dto.department;
    }
    if (dto.joiningDate) teacherUpdates.joiningDate = new Date(dto.joiningDate);

    const updatedTeacher = await this.prisma.teacher.update({
      where: { id },
      data: teacherUpdates,
      include: {
        user: true,
        subjects: {
          include: {
            subject: true,
          },
        },
      },
    });

    return updatedTeacher;
  }

  async assignSubject(id: string, subjectId: string) {
    // Check if relation already exists
    const existing = await this.prisma.subjectTeacher.findUnique({
      where: {
        subjectId_teacherId: {
          subjectId,
          teacherId: id,
        },
      },
    });

    if (existing) {
      return { success: true, message: 'Subject already assigned' };
    }

    await this.prisma.subjectTeacher.create({
      data: {
        subjectId,
        teacherId: id,
      },
    });

    return { success: true, message: 'Subject assigned successfully' };
  }

  async getMySchedule(userId: string) {
    const teacher = await this.prisma.teacher.findUnique({
      where: { userId },
    });

    if (!teacher) {
      return [];
    }

    return this.prisma.timetableSlot.findMany({
      where: { teacherId: teacher.id },
      include: {
        subject: true,
        section: {
          include: {
            class: true,
          },
        },
      },
    });
  }

  async getMyClasses(userId: string) {
    const teacher = await this.prisma.teacher.findUnique({
      where: { userId },
    });

    if (!teacher) {
      return [];
    }

    // Return classes where this teacher teaches
    const timetableClasses = await this.prisma.timetableSlot.findMany({
      where: { teacherId: teacher.id },
      select: {
        section: {
          select: {
            id: true,
            name: true,
            class: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
    });

    // Unique classes
    const uniqueClassesMap = new Map();
    timetableClasses.forEach((slot) => {
      if (!slot.section || !slot.section.class) return;
      const classId = slot.section.class.id;
      const className = slot.section.class.name;
      const sectionId = slot.section.id;
      const sectionName = slot.section.name;

      const key = `${classId}-${sectionId}`;
      if (!uniqueClassesMap.has(key)) {
        uniqueClassesMap.set(key, {
          id: classId,
          name: className,
          section: { id: sectionId, name: sectionName },
        });
      }
    });

    return Array.from(uniqueClassesMap.values());
  }
}
