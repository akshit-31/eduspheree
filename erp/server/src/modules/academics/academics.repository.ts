import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../config/database/prisma.service';
import { AcademicYear, Class, Section, Subject } from '@prisma/client';

@Injectable()
export class AcademicsRepository {
  constructor(private prisma: PrismaService) {}

  async createAcademicYear(data: any): Promise<AcademicYear> {
    return this.prisma.academicYear.create({ data });
  }

  async getActiveAcademicYear(): Promise<AcademicYear | null> {
    return this.prisma.academicYear.findFirst({
      where: { isCurrent: true },
    });
  }

  async createClass(data: any): Promise<Class> {
    return this.prisma.class.create({ data });
  }

  async getClasses(): Promise<Class[]> {
    return this.prisma.class.findMany({
      include: {
        sections: true,
        subjects: true,
      },
    });
  }

  async createSubject(data: any): Promise<Subject> {
    return this.prisma.subject.create({ data });
  }
}
