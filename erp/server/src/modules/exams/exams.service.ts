import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../config/database/prisma.service';
import { ExamsRepository } from './exams.repository';
import { ExamStatus, AbsenceType, ExamResultStatus } from '@prisma/client';

@Injectable()
export class ExamsService {
  constructor(
    private examsRepo: ExamsRepository,
    private prisma: PrismaService,
  ) {}

  async createExam(dto: any) {
    const data = {
      ...dto,
      startDate: new Date(dto.startDate),
      endDate: new Date(dto.endDate),
    };
    return this.examsRepo.createExam(data);
  }

  async getExams(classId?: string, academicYearId?: string) {
    return this.examsRepo.getExamsByClass(classId, academicYearId);
  }

  async getExamById(id: string) {
    const exam = await this.examsRepo.getExamById(id);
    if (!exam) throw new NotFoundException('Exam not found');
    return exam;
  }

  async updateExam(id: string, updates: any) {
    return this.examsRepo.updateExam(id, updates);
  }

  async deleteExam(id: string) {
    return this.examsRepo.deleteExam(id);
  }

  async addSubject(examId: string, subjectData: any) {
    return this.examsRepo.addSubjectToExam(examId, subjectData);
  }

  async publishExam(id: string) {
    return this.examsRepo.updateExamStatus(id, ExamStatus.PUBLISHED);
  }

  async freeze(examId: string, userId: string) {
    return this.examsRepo.freezeExam(examId, userId);
  }

  async unfreeze(examId: string) {
    return this.examsRepo.unfreezeExam(examId);
  }

  async saveResult(dto: any) {
    return this.prisma.examResult.upsert({
      where: {
        examId_studentId: {
          examId: dto.examId,
          studentId: dto.studentId,
        },
      },
      update: dto,
      create: dto,
    });
  }

  async enterMarks(examId: string, marksData: any) {
    const { subjectId, marks } = marksData;

    const subject = await this.prisma.subject.findUnique({
      where: { id: subjectId },
    });
    if (!subject) throw new NotFoundException('Subject not found');

    const examSubject = await this.prisma.examSubject.findUnique({
      where: { examId_subjectId: { examId, subjectId } },
    });
    if (!examSubject) throw new NotFoundException('Subject is not scheduled for this exam');

    const subjectTotalMarks = examSubject.totalMarks;

    const ops = marks.map(async (item: any) => {
      // Find or create ExamResult
      let examResult = await this.prisma.examResult.findUnique({
        where: { examId_studentId: { examId, studentId: item.studentId } },
      });

      if (!examResult) {
        examResult = await this.prisma.examResult.create({
          data: {
            examId,
            studentId: item.studentId,
            totalMarks: 0,
            obtainedMarks: 0,
            percentage: 0,
            result: 'FAIL',
          },
        });
      }

      // Upsert ExamMark
      const existingMark = await this.prisma.examMark.findFirst({
        where: { examResultId: examResult.id, subjectName: subject.name },
      });

      const theoryObtained = parseFloat(item.theoryObtained || 0);
      const practicalObtained = parseFloat(item.practicalObtained || 0);
      const internalObtained = parseFloat(item.internalObtained || 0);
      const obtained = item.isAbsent
        ? 0
        : (item.obtainedMarks !== undefined
            ? parseFloat(item.obtainedMarks)
            : (theoryObtained + practicalObtained + internalObtained));

      const markData = {
        examResultId: examResult.id,
        subjectName: subject.name,
        subjectCode: subject.code,
        totalMarks: subjectTotalMarks,
        obtainedMarks: obtained,
        theoryObtained,
        practicalObtained,
        internalObtained,
        isAbsent: !!item.isAbsent,
        absenceType: item.isAbsent ? (item.absenceType as AbsenceType || 'ABSENT') : null,
      };

      if (existingMark) {
        await this.prisma.examMark.update({
          where: { id: existingMark.id },
          data: markData,
        });
      } else {
        await this.prisma.examMark.create({
          data: markData,
        });
      }

      // Recalculate ExamResult
      const allMarks = await this.prisma.examMark.findMany({
        where: { examResultId: examResult.id },
      });

      const totalMarksSum = allMarks.reduce((acc, curr) => acc + curr.totalMarks, 0);
      const obtainedMarksSum = allMarks.reduce((acc, curr) => acc + curr.obtainedMarks, 0);
      const percentage = totalMarksSum > 0 ? Math.round((obtainedMarksSum / totalMarksSum) * 10000) / 100 : 0;

      let pass = true;
      for (const m of allMarks) {
        const es = await this.prisma.examSubject.findFirst({
          where: { examId, subject: { name: m.subjectName } },
        });
        const passMarks = es ? es.passMarks : (m.totalMarks * 0.4);
        if (m.obtainedMarks < passMarks || m.isAbsent) {
          pass = false;
        }
      }

      let grade = 'F';
      if (percentage >= 90) grade = 'A+';
      else if (percentage >= 80) grade = 'A';
      else if (percentage >= 70) grade = 'B';
      else if (percentage >= 60) grade = 'C';
      else if (percentage >= 50) grade = 'D';
      else if (percentage >= 40) grade = 'E';

      await this.prisma.examResult.update({
        where: { id: examResult.id },
        data: {
          totalMarks: totalMarksSum,
          obtainedMarks: obtainedMarksSum,
          percentage,
          grade,
          result: pass ? ExamResultStatus.PASS : ExamResultStatus.FAIL,
        },
      });
    });

    await Promise.all(ops);
    return { success: true };
  }

  async getConsolidated(examId: string) {
    const exam = await this.examsRepo.getExamById(examId);
    if (!exam) throw new NotFoundException('Exam not found');

    const results = await this.prisma.examResult.findMany({
      where: { examId },
      include: {
        student: {
          include: {
            user: { select: { firstName: true, lastName: true } },
            currentClass: true,
            section: true,
          },
        },
        marks: true,
      },
    });

    const formattedResults = results.map(r => {
      const className = r.student.currentClass?.name || 'N/A';
      const sectionName = r.student.section?.name || 'N/A';

      return {
        studentId: r.studentId,
        studentName: `${r.student.user.firstName} ${r.student.user.lastName}`,
        admissionNo: r.student.admissionNumber,
        totalMarks: r.totalMarks,
        obtainedMarks: r.obtainedMarks,
        percentage: r.percentage,
        grade: r.grade || 'N/A',
        rank: r.rank || 0,
        result: r.result,
        remarks: r.remarks || '',
        student: {
          currentClass: r.student.currentClass,
          class: className,
          section: r.student.section,
          rollNumber: r.student.rollNumber || '',
        },
        exam: {
          name: exam.name,
          academicYear: exam.academicYear?.name || 'N/A',
        },
        marks: r.marks.map(m => ({
          subjectName: m.subjectName,
          totalMarks: m.totalMarks,
          obtainedMarks: m.obtainedMarks,
          grade: m.grade || 'N/A',
          isAbsent: m.isAbsent,
        })),
      };
    });

    // Sort to assign ranks
    const sorted = [...formattedResults].sort((a, b) => b.obtainedMarks - a.obtainedMarks);
    sorted.forEach((item, index) => {
      const orig = formattedResults.find(r => r.studentId === item.studentId);
      if (orig) orig.rank = index + 1;
    });

    return {
      exam,
      results: formattedResults,
    };
  }

  async submitResults(dto: any) {
    const { examId, results } = dto;

    const ops = results.map((r: any) => {
      return this.prisma.examResult.update({
        where: {
          examId_studentId: {
            examId,
            studentId: r.studentId,
          },
        },
        data: {
          isPublished: true,
          publishedAt: new Date(),
          remarks: r.remarks || undefined,
        },
      });
    });

    await Promise.all(ops);
    await this.examsRepo.updateExamStatus(examId, ExamStatus.PUBLISHED);
    return { success: true };
  }

  async getStudentResults(studentId: string, params: any = {}) {
    let actualStudentId = studentId;

    if (studentId === 'me') {
      const student = await this.prisma.student.findUnique({
        where: { userId: params.userId },
      });
      if (!student) throw new NotFoundException('Student profile not found');
      actualStudentId = student.id;
    }

    return this.prisma.examResult.findMany({
      where: {
        studentId: actualStudentId,
        isPublished: true,
      },
      include: {
        exam: {
          include: {
            academicYear: true,
          },
        },
        marks: true,
      },
    });
  }

  async getReport(examId: string, queryParams: any = {}) {
    const { studentId } = queryParams;
    const consolidated = await this.getConsolidated(examId);

    if (studentId) {
      const studentResult = consolidated.results.find(r => r.studentId === studentId);
      return {
        results: studentResult ? [studentResult] : [],
        stats: {
          totalStudents: consolidated.results.length,
        },
      };
    }

    return {
      results: consolidated.results,
      stats: {
        totalStudents: consolidated.results.length,
      },
    };
  }

  async getExamResults(examId: string) {
    return this.prisma.examResult.findMany({
      where: { examId },
      include: { student: { include: { user: true } }, marks: true },
    });
  }

  async getStudentExams() {
    return this.prisma.exam.findMany({
      where: { status: 'PUBLISHED' },
      include: { examSubjects: { include: { subject: true } } },
    });
  }

  async getTeacherTasks() {
    return this.prisma.exam.findMany({
      where: { status: { in: ['DRAFT', 'SCHEDULED', 'IN_PROGRESS', 'MARKS_ENTRY'] } },
      include: { class: true },
    });
  }
}
