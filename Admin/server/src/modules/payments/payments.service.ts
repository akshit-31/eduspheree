import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../config/prisma/prisma.module';
import { CreatePaymentDto, UpdatePaymentDto } from './dto/payments.dto';
import { PaymentStatus, InvoiceStatus } from '@prisma/client';

@Injectable()
export class PaymentsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    return this.prisma.payment.findMany({
      include: {
        invoice: { select: { invoiceNumber: true, totalAmount: true } },
      },
      orderBy: { paidAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const payment = await this.prisma.payment.findUnique({
      where: { id },
      include: { invoice: true },
    });

    if (!payment) throw new NotFoundException('Payment not found');
    return payment;
  }

  async create(dto: CreatePaymentDto, currentUserId: string) {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id: dto.invoiceId },
    });

    if (!invoice) {
      throw new NotFoundException('Invoice not found');
    }

    if (invoice.status === InvoiceStatus.PAID) {
      throw new BadRequestException('Invoice is already fully paid');
    }

    // 1. Create the payment
    const payment = await this.prisma.payment.create({
      data: {
        ...dto,
        status: PaymentStatus.SUCCESS,
        processedBy: currentUserId,
      },
    });

    // 2. Automatically mark the invoice as PAID if the payment succeeds
    await this.prisma.invoice.update({
      where: { id: dto.invoiceId },
      data: {
        status: InvoiceStatus.PAID,
        paymentDate: payment.paidAt,
        paymentMethod: dto.paymentMethod,
        transactionId: dto.transactionId,
      },
    });

    return payment;
  }

  async update(id: string, dto: UpdatePaymentDto) {
    const payment = await this.prisma.payment.findUnique({ where: { id } });
    if (!payment) throw new NotFoundException('Payment not found');

    return this.prisma.payment.update({
      where: { id },
      data: dto,
    });
  }
}
