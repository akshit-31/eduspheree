import { Injectable, NotFoundException, Header } from '@nestjs/common';
import { PrismaService } from '../../config/prisma/prisma.module';
import { MailerService } from '../mailer/mailer.service';
import { CreateInvoiceDto, UpdateInvoiceDto } from './dto/invoices.dto';
import { randomBytes } from 'crypto';

@Injectable()
export class InvoicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mailer: MailerService,
  ) {}

  async findAll() {
    return this.prisma.invoice.findMany({
      include: {
        subscription: {
          include: { school: { select: { id: true, name: true } } },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async exportCsv() {
    const invoices = await this.prisma.invoice.findMany({
      include: {
        subscription: { include: { school: { select: { name: true } } } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const header = 'Invoice Number,School,Status,Amount,Due Date\n';
    const rows = invoices
      .map(
        (inv: any) =>
          `${inv.invoiceNumber},"${inv.subscription.school.name}",${inv.status},${inv.totalAmount},${inv.dueDate.toISOString().split('T')[0]}`,
      )
      .join('\n');

    return header + rows;
  }

  async findOne(id: string) {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id },
      include: {
        subscription: { include: { school: true } },
        payments: { orderBy: { paidAt: 'desc' } },
      },
    });

    if (!invoice) throw new NotFoundException('Invoice not found');
    return invoice;
  }

  async create(dto: CreateInvoiceDto) {
    const invoiceNumber = `INV-${Date.now().toString().slice(-6)}-${randomBytes(2).toString('hex').toUpperCase()}`;

    const invoice = await this.prisma.invoice.create({
      data: {
        ...dto,
        invoiceNumber,
        billingPeriodStart: new Date(dto.billingPeriodStart),
        billingPeriodEnd: new Date(dto.billingPeriodEnd),
        dueDate: new Date(dto.dueDate),
      },
      include: {
        subscription: { include: { school: true } },
      },
    });

    // Send invoice due email
    await this.mailer.sendInvoiceDueEmail(
      invoice.subscription.school.email,
      invoice.subscription.school.name,
      invoice.invoiceNumber,
      invoice.totalAmount,
      invoice.dueDate.toISOString().split('T')[0],
    );

    return invoice;
  }

  async update(id: string, dto: UpdateInvoiceDto) {
    const invoice = await this.prisma.invoice.findUnique({ where: { id } });
    if (!invoice) throw new NotFoundException('Invoice not found');

    const updateData: any = { ...dto };
    if (dto.paymentDate) updateData.paymentDate = new Date(dto.paymentDate);

    return this.prisma.invoice.update({
      where: { id },
      data: updateData,
    });
  }

  async remove(id: string) {
    const invoice = await this.prisma.invoice.findUnique({ where: { id } });
    if (!invoice) throw new NotFoundException('Invoice not found');

    await this.prisma.invoice.delete({ where: { id } });
    return { message: 'Invoice deleted' };
  }
}
