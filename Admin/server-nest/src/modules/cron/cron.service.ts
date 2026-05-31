import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../../config/prisma/prisma.module';
import { MailerService } from '../mailer/mailer.service';
import { InvoiceStatus } from '@prisma/client';

@Injectable()
export class CronService {
  private readonly logger = new Logger(CronService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailer: MailerService,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_8AM)
  async handleDueInvoices() {
    this.logger.log('Running daily check for due invoices...');

    // Find invoices due in the next 3 days
    const inThreeDays = new Date();
    inThreeDays.setDate(inThreeDays.getDate() + 3);

    const invoices = await this.prisma.invoice.findMany({
      where: {
        status: InvoiceStatus.PENDING,
        dueDate: {
          lte: inThreeDays,
          gte: new Date(),
        },
      },
      include: {
        subscription: { include: { school: true } },
      },
    });

    for (const invoice of invoices) {
      this.logger.log(`Sending reminder for invoice ${invoice.invoiceNumber}`);
      await this.mailer.sendInvoiceDueEmail(
        invoice.subscription.school.email,
        invoice.subscription.school.name,
        invoice.invoiceNumber,
        invoice.totalAmount,
        invoice.dueDate.toISOString().split('T')[0],
      );
    }
  }
}
