import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../config/database/prisma.service';

@Injectable()
export class EnquiriesService {
  constructor(private readonly prisma: PrismaService) {}

  async getEnquiries() {
    return this.prisma.enquiry.findMany({
      include: { class: true, academicYear: true, followUps: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createEnquiry(data: any) {
    return this.prisma.enquiry.create({ data });
  }

  async updateEnquiry(id: string, data: any) {
    return this.prisma.enquiry.update({ where: { id }, data });
  }

  async followUpEnquiry(id: string, data: any) {
    return this.prisma.enquiryFollowUp.create({
      data: {
        enquiryId: id,
        ...data,
      },
    });
  }
}
