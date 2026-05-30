import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../config/database/prisma.service';

@Injectable()
export class LibraryService {
  constructor(private prisma: PrismaService) {}

  async createBook(dto: any) {
    const data = { ...dto };
    data.totalCopies = parseInt(data.totalCopies, 10) || 1;
    data.availableCopies = data.availableCopies !== undefined ? parseInt(data.availableCopies, 10) : data.totalCopies;
    if (data.price !== undefined) data.price = parseFloat(data.price);
    if (data.publishedYear !== undefined) data.publishedYear = parseInt(data.publishedYear, 10) || null;

    return this.prisma.book.create({ data });
  }

  async getAllBooks(params: any = {}) {
    const { search, category, status } = params;
    const where: any = {};
    if (category) where.category = category;
    if (status) where.status = status;
    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { author: { contains: search, mode: 'insensitive' } },
      ];
    }
    return this.prisma.book.findMany({ where });
  }

  async getBookById(id: string) {
    const book = await this.prisma.book.findUnique({ where: { id } });
    if (!book) throw new NotFoundException('Book not found');
    return book;
  }

  async updateBook(id: string, updates: any) {
    const data = { ...updates };
    if (data.totalCopies !== undefined) data.totalCopies = parseInt(data.totalCopies, 10);
    if (data.availableCopies !== undefined) data.availableCopies = parseInt(data.availableCopies, 10);
    if (data.price !== undefined) data.price = parseFloat(data.price);
    if (data.publishedYear !== undefined) data.publishedYear = parseInt(data.publishedYear, 10);

    return this.prisma.book.update({
      where: { id },
      data,
    });
  }

  async issueBook(dto: any) {
    const studentId = dto.studentId || dto.borrowerId;
    if (!studentId) throw new BadRequestException('Borrower studentId is required');

    return this.prisma.$transaction(async (tx) => {
      const book = await tx.book.findUnique({ where: { id: dto.bookId } });
      if (!book) throw new NotFoundException('Book not found');
      if (book.availableCopies <= 0) throw new BadRequestException('Book is currently out of stock');

      const issue = await tx.libraryIssue.create({
        data: {
          bookId: dto.bookId,
          studentId,
          dueDate: new Date(dto.dueDate),
          remarks: dto.remarks || '',
          status: 'ISSUED',
        },
      });

      await tx.book.update({
        where: { id: dto.bookId },
        data: { availableCopies: { decrement: 1 } },
      });

      return issue;
    });
  }

  async returnBook(dto: any) {
    return this.prisma.$transaction(async (tx) => {
      const issue = await tx.libraryIssue.findUnique({
        where: { id: dto.issueId },
      });
      if (!issue) throw new NotFoundException('Issue record not found');
      if (issue.status === 'RETURNED') return issue;

      const updatedIssue = await tx.libraryIssue.update({
        where: { id: dto.issueId },
        data: {
          returnDate: new Date(),
          status: 'RETURNED',
          fineAmount: parseFloat(dto.fineAmount || 0),
          conditionOnReturn: dto.conditionOnReturn || dto.condition || 'GOOD',
          remarks: dto.remarks || undefined,
        },
      });

      await tx.book.update({
        where: { id: issue.bookId },
        data: { availableCopies: { increment: 1 } },
      });

      return updatedIssue;
    });
  }

  async renewBook(dto: any) {
    return this.prisma.libraryIssue.update({
      where: { id: dto.issueId },
      data: {
        dueDate: dto.newDueDate ? new Date(dto.newDueDate) : new Date(Date.now() + 14 * 24 * 60 * 60 * 1000), // default 14 days extension
        renewalCount: { increment: 1 },
      },
    });
  }

  async reserveBook(dto: any) {
    return this.prisma.libraryReservation.create({
      data: {
        bookId: dto.bookId,
        studentId: dto.studentId || dto.borrowerId || null,
        teacherId: dto.teacherId || (dto.borrowerType === 'TEACHER' ? dto.borrowerId : null),
        expiryDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days from now
      },
    });
  }

  async getReservations(params: any = {}) {
    return this.prisma.libraryReservation.findMany({
      include: {
        book: true,
        student: { include: { user: { select: { firstName: true, lastName: true } } } },
        teacher: { include: { user: { select: { firstName: true, lastName: true } } } },
      },
      orderBy: { reservationDate: 'desc' },
    });
  }

  async getIssues(params: any = {}) {
    const where: any = {};
    if (params.studentId) where.studentId = params.studentId;
    if (params.bookId) where.bookId = params.bookId;
    if (params.status) where.status = params.status;

    return this.prisma.libraryIssue.findMany({
      where,
      include: {
        book: true,
        student: { include: { user: { select: { firstName: true, lastName: true } } } },
      },
      orderBy: { issueDate: 'desc' },
    });
  }

  async getOverdue() {
    return this.prisma.libraryIssue.findMany({
      where: {
        status: 'ISSUED',
        dueDate: { lt: new Date() },
      },
      include: { book: true, student: { include: { user: true } } },
    });
  }
}
