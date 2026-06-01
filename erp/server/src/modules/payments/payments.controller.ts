import { Controller, Get, Post } from '@nestjs/common';
import { PaymentsService } from './payments.service';

@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Get('my-history')
  getMyHistory() {
    return { success: true, data: [] };
  }

  @Post('create-order')
  createOrder() {
    return { success: true, data: {} };
  }

  @Post('verify')
  verifyPayment() {
    return { success: true, message: 'Payment verified' };
  }
}
