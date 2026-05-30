import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../config/database/prisma.service';

@Injectable()
export class LibraryRepository {
  constructor(private prisma: PrismaService) {}

  async createBook(data: any) {
    return this.prisma.book.create({ data });
  }

  async getAllBooks() {
    return this.prisma.book.findMany();
  }

  async issueBook(data: any) {
    return this.prisma.$transaction(async (tx) => {
      const issue = await tx.libraryIssue.create({ data });
      await tx.book.update({
        where: { id: data.bookId },
        data: { availableCopies: { decrement: 1 } },
      });
      return issue;
    });
  }
}
