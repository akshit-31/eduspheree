import {
  Controller,
  Post,
  Body,
  Headers,
  BadRequestException,
  HttpCode,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { PaymentsService } from '../payments/payments.service';
import * as crypto from 'crypto';

@Controller('webhooks')
export class WebhooksController {
  private readonly logger = new Logger(WebhooksController.name);

  constructor(private readonly paymentsService: PaymentsService) {}

  @Post('razorpay')
  @HttpCode(HttpStatus.OK)
  async handleRazorpayWebhook(
    @Body() body: any,
    @Headers('x-razorpay-signature') signature: string,
  ) {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;

    if (!secret) {
      this.logger.warn('Razorpay webhook secret not configured');
      return { status: 'ignored' };
    }

    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(JSON.stringify(body))
      .digest('hex');

    if (expectedSignature !== signature) {
      throw new BadRequestException('Invalid signature');
    }

    if (body.event === 'payment.captured') {
      const paymentData = body.payload.payment.entity;
      const invoiceId = paymentData.notes.invoiceId;
      const paymentMonth = paymentData.notes.paymentMonth;

      if (invoiceId) {
        await this.paymentsService.create(
          {
            invoiceId,
            amount: paymentData.amount / 100, // Razorpay amounts are in paise
            paymentMethod: 'RAZORPAY',
            transactionId: paymentData.id,
            notes: paymentMonth 
              ? `Auto-captured from webhook for month: ${paymentMonth}`
              : 'Auto-captured from webhook',
          },
          'SYSTEM_WEBHOOK',
        );
        this.logger.log(`Auto-captured payment for invoice ${invoiceId}`);
      }
    }

    return { status: 'success' };
  }

  @Post('stripe')
  @HttpCode(HttpStatus.OK)
  async handleStripeWebhook(
    @Body() body: any,
    @Headers('stripe-signature') signature: string,
  ) {
    const secret = process.env.STRIPE_WEBHOOK_SECRET;

    if (!secret) {
      this.logger.warn('Stripe webhook secret not configured');
      return { status: 'ignored' };
    }

    // In a real implementation, you'd use the Stripe SDK to verify:
    // stripe.webhooks.constructEvent(request.rawBody, signature, secret)
    // Here we're just parsing the parsed body for demonstration
    if (body.type === 'payment_intent.succeeded') {
      const paymentIntent = body.data.object;
      const invoiceId = paymentIntent.metadata?.invoiceId;

      if (invoiceId) {
        await this.paymentsService.create(
          {
            invoiceId,
            amount: paymentIntent.amount / 100, // Stripe amounts are in cents
            paymentMethod: 'STRIPE',
            transactionId: paymentIntent.id,
            notes: 'Auto-captured from Stripe webhook',
          },
          'SYSTEM_WEBHOOK',
        );
        this.logger.log(
          `Auto-captured Stripe payment for invoice ${invoiceId}`,
        );
      }
    }

    return { status: 'success' };
  }
}
