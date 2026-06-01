import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../../config/prisma/prisma.module';
import { MailerService } from '../mailer/mailer.service';
import { InvoiceStatus, SubscriptionStatus } from '@prisma/client';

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

  @Cron(CronExpression.EVERY_DAY_AT_8AM)
  async handleExpiringSubscriptions() {
    this.logger.log('Running daily check for expiring subscriptions...');
    const now = new Date();
    
    // Find ACTIVE subscriptions
    const subscriptions = await this.prisma.subscription.findMany({
      where: { status: SubscriptionStatus.ACTIVE },
      include: { school: true },
    });

    for (const sub of subscriptions) {
      const daysLeft = Math.ceil((sub.endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      
      if (daysLeft === 7 || daysLeft === 3) {
        this.logger.log(`Subscription for ${sub.school.schoolCode} expires in ${daysLeft} days. Sending warning email.`);
        await this.mailer.sendSubscriptionExpiringEmail(
          sub.school.email,
          sub.school.name,
          sub.endDate.toISOString().split('T')[0],
          daysLeft
        );
      } else if (daysLeft <= 0) {
        this.logger.log(`Subscription for ${sub.school.schoolCode} has expired. Updating status.`);
        // Mark as EXPIRED
        await this.prisma.subscription.update({
          where: { id: sub.id },
          data: { status: SubscriptionStatus.EXPIRED }
        });
        
        await this.mailer.sendSubscriptionExpiredEmail(
          sub.school.email,
          sub.school.name,
          sub.endDate.toISOString().split('T')[0]
        );
      }
    }
  }
}
