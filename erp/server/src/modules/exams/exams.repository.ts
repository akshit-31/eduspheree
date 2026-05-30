import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../config/database/prisma.service';
import { ExamStatus, ExamType } from '@prisma/client';

@Injectable()
export class ExamsRepository {
  constructor(private prisma: PrismaService) {}

  async createExam(data: any) {
    const { subjects, ...rest } = data;
    return this.prisma.exam.create({
      data: {
        name: rest.name,
        description: rest.description,
        examType: (rest.examType || rest.type || 'TERM') as ExamType,
        status: (rest.status || 'DRAFT') as ExamStatus,
        classId: rest.classId,
        academicYearId: rest.academicYearId,
        termId: rest.termId || null,
        gradeScaleId: rest.gradeScaleId || null,
        startDate: new Date(rest.startDate),
        endDate: new Date(rest.endDate),
        examSubjects: subjects ? {
          create: subjects.map((sub: any) => ({
            subjectId: sub.subjectId,
            examDate: new Date(sub.examDate),
            startTime: sub.startTime,
            duration: sub.duration || 180, // default 3 hours
            totalMarks: sub.totalMarks || 100,
            passMarks: sub.passingMarks || sub.passMarks || 40,
          })),
        } : undefined,
      },
      include: {
        examSubjects: { include: { subject: true } },
      },
    });
  }

  async getExamsByClass(classId?: string, academicYearId?: string) {
    const where: any = {};
    if (classId) where.classId = classId;
    if (academicYearId) where.academicYearId = academicYearId;

    return this.prisma.exam.findMany({
      where,
      include: {
        examSubjects: { include: { subject: true } },
        class: true,
      },
      orderBy: { startDate: 'desc' },
    });
  }

  async getExamById(id: string) {
    return this.prisma.exam.findUnique({
      where: { id },
      include: {
        examSubjects: { include: { subject: true } },
        class: true,
        term: true,
        gradeScale: true,
        academicYear: true,
      },
    });
  }

  async updateExam(id: string, updates: any) {
    const { subjects, ...rest } = updates;
    
    if (subjects) {
      // Re-create subjects
      await this.prisma.examSubject.deleteMany({ where: { examId: id } });
    }

    return this.prisma.exam.update({
      where: { id },
      data: {
        name: rest.name,
        description: rest.description,
        examType: rest.examType ? (rest.examType as ExamType) : undefined,
        status: rest.status ? (rest.status as ExamStatus) : undefined,
        classId: rest.classId,
        academicYearId: rest.academicYearId,
        termId: rest.termId,
        gradeScaleId: rest.gradeScaleId,
        startDate: rest.startDate ? new Date(rest.startDate) : undefined,
        endDate: rest.endDate ? new Date(rest.endDate) : undefined,
        examSubjects: subjects ? {
          create: subjects.map((sub: any) => ({
            subjectId: sub.subjectId,
            examDate: new Date(sub.examDate),
            startTime: sub.startTime,
            duration: sub.duration || 180,
            totalMarks: sub.totalMarks || 100,
            passMarks: sub.passingMarks || sub.passMarks || 40,
          })),
        } : undefined,
      },
      include: {
        examSubjects: { include: { subject: true } },
      },
    });
  }

  async deleteExam(id: string) {
    return this.prisma.exam.delete({
      where: { id },
    });
  }

  async updateExamStatus(id: string, status: ExamStatus) {
    return this.prisma.exam.update({
      where: { id },
      data: { status },
    });
  }

  async freezeExam(id: string, frozenBy: string) {
    return this.prisma.exam.update({
      where: { id },
      data: {
        isFrozen: true,
        frozenAt: new Date(),
        frozenBy,
      },
    });
  }

  async unfreezeExam(id: string) {
    return this.prisma.exam.update({
      where: { id },
      data: {
        isFrozen: false,
        frozenAt: null,
        frozenBy: null,
      },
    });
  }

  async addSubjectToExam(examId: string, sub: any) {
    return this.prisma.examSubject.create({
      data: {
        examId,
        subjectId: sub.subjectId,
        examDate: new Date(sub.examDate),
        startTime: sub.startTime,
        duration: sub.duration || 180,
        totalMarks: sub.totalMarks,
        passMarks: sub.passingMarks || sub.passMarks || 40,
      },
      include: { subject: true },
    });
  }
}
