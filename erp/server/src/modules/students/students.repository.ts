import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../config/database/prisma.service';
import { Student } from '@prisma/client';

@Injectable()
export class StudentsRepository {
  constructor(private prisma: PrismaService) {}

  async createStudent(data: any): Promise<Student> {
    return this.prisma.student.create({ data });
  }

  async findById(id: string): Promise<Student | null> {
    return this.prisma.student.findUnique({
      where: { id },
      include: {
        user: true,
        currentClass: true,
        section: true,
      },
    });
  }

  async findAll(filters: any = {}): Promise<Student[]> {
    return this.prisma.student.findMany({
      where: filters,
      include: {
        user: {
          select: { firstName: true, lastName: true, email: true, avatar: true },
        },
        currentClass: true,
        section: true,
      },
    });
  }

  async findAndCount(
    filters: any = {},
    search: string = '',
    page: number = 1,
    limit: number = 50,
  ): Promise<{ students: Student[]; total: number }> {
    const skip = (page - 1) * limit;

    const where: any = { ...filters };

    if (search) {
      where.OR = [
        { admissionNumber: { contains: search, mode: 'insensitive' } },
        {
          user: {
            OR: [
              { firstName: { contains: search, mode: 'insensitive' } },
              { lastName: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
            ],
          },
        },
      ];
    }

    const [students, total] = await this.prisma.$transaction([
      this.prisma.student.findMany({
        where,
        skip,
        take: limit,
        include: {
          user: {
            select: { firstName: true, lastName: true, email: true, avatar: true },
          },
          currentClass: true,
          section: true,
        },
        orderBy: { admissionNumber: 'asc' },
      }),
      this.prisma.student.count({ where }),
    ]);

    return { students, total };
  }

  async updateStudent(id: string, data: any): Promise<Student> {
    return this.prisma.student.update({
      where: { id },
      data,
    });
  }
}
