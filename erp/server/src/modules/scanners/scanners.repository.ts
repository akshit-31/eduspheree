import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../config/database/prisma.service';

@Injectable()
export class ScannersRepository {
  constructor(private prisma: PrismaService) {}

  async findById(id: string) {
    return this.prisma.qRScanner.findUnique({
      where: { id },
    });
  }

  async createScanner(data: any) {
    return this.prisma.qRScanner.create({ data });
  }

  async getAllScanners() {
    return this.prisma.qRScanner.findMany();
  }
}
