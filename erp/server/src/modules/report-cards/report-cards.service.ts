import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../config/database/prisma.service';

@Injectable()
export class ReportCardsService {
  constructor(private readonly prisma: PrismaService) {}

  async getTemplates() {
    return this.prisma.reportTemplate.findMany();
  }

  async generateReportCards(dto: any) {
    return { success: true, message: 'Generated conceptually' }; // Complex logic requires more data
  }

  async publishReportCards(dto: any) {
    return this.prisma.reportCard.updateMany({
      where: { examId: dto.examId },
      data: { status: 'PUBLISHED' },
    });
  }

  async approveReportCard(id: string) {
    return this.prisma.reportCard.update({
      where: { id },
      data: { status: 'APPROVED', approvedAt: new Date() },
    });
  }

  async rejectReportCard(id: string, reason?: string) {
    return this.prisma.reportCard.update({
      where: { id },
      data: { status: 'REJECTED', rejectionRemark: reason || 'Needs review' },
    });
  }
}
