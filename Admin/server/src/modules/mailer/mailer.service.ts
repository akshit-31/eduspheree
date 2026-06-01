import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';

export interface SendMailOptions {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
}

@Injectable()
export class MailerService {
  private readonly logger = new Logger(MailerService.name);
  private transporter: Transporter | null = null;
  private readonly enabled: boolean;
  private readonly from: string;

  constructor(private readonly config: ConfigService) {
    this.enabled = config.get<boolean>('smtp.enabled') ?? false;
    this.from =
      config.get<string>('smtp.from') ??
      'EduSphere Admin <noreply@edusphere.com>';

    if (this.enabled) {
      this.transporter = nodemailer.createTransport({
        host: config.get<string>('smtp.host'),
        port: config.get<number>('smtp.port') ?? 587,
        secure: config.get<boolean>('smtp.secure') ?? false,
        auth: {
          user: config.get<string>('smtp.user'),
          pass: config.get<string>('smtp.password'),
        },
      });

      this.logger.log('SMTP mailer initialized');
    } else {
      this.logger.warn('SMTP is disabled — emails will be logged only');
    }
  }

  async sendMail(options: SendMailOptions): Promise<void> {
    if (!this.enabled || !this.transporter) {
      // In dev/when disabled, log the email content instead of sending
      this.logger.debug(
        `[EMAIL SKIPPED] To: ${Array.isArray(options.to) ? options.to.join(', ') : options.to} | Subject: ${options.subject}`,
      );
      return;
    }

    try {
      await this.transporter.sendMail({
        from: this.from,
        to: options.to,
        subject: options.subject,
        html: options.html,
        text: options.text,
      });
      this.logger.log(
        `Email sent to: ${Array.isArray(options.to) ? options.to.join(', ') : options.to} | Subject: ${options.subject}`,
      );
    } catch (err) {
      this.logger.error(`Failed to send email: ${(err as Error).message}`, err);
      // Do NOT throw — email failure should NOT crash the request
    }
  }

  // ── Pre-built Templates ───────────────────────────────────────────────────

  async sendWelcomeEmail(
    to: string,
    name: string,
    tempPassword?: string,
  ): Promise<void> {
    await this.sendMail({
      to,
      subject: 'Welcome to EduSphere Admin Portal',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #3B82F6;">Welcome to EduSphere! 🎉</h2>
          <p>Hi ${name},</p>
          <p>Your admin account has been created successfully.</p>
          ${
            tempPassword
              ? `<p><strong>Temporary Password:</strong> <code>${tempPassword}</code></p>
          <p>Please change your password on first login.</p>`
              : ''
          }
          <p>Access the admin portal at: <a href="${process.env.ADMIN_PORTAL_URL ?? 'http://localhost:3000'}">Admin Portal</a></p>
          <hr />
          <p style="color: #6B7280; font-size: 12px;">EduSphere Multi-Tenant School ERP</p>
        </div>
      `,
    });
  }

  async sendSchoolProvisionedEmail(
    to: string,
    schoolName: string,
    schoolCode: string,
  ): Promise<void> {
    await this.sendMail({
      to,
      subject: `School "${schoolName}" has been provisioned`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #10B981;">School Provisioned ✅</h2>
          <p>The school <strong>${schoolName}</strong> (Code: <code>${schoolCode}</code>) has been successfully provisioned and is now ACTIVE.</p>
          <p>The school administrator can now log in and start configuring the platform.</p>
          <hr />
          <p style="color: #6B7280; font-size: 12px;">EduSphere Admin Portal</p>
        </div>
      `,
    });
  }

  async sendInvoiceDueEmail(
    to: string,
    schoolName: string,
    invoiceNumber: string,
    amount: number,
    dueDate: string,
  ): Promise<void> {
    await this.sendMail({
      to,
      subject: `Invoice ${invoiceNumber} Due Reminder`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #F59E0B;">⚠️ Invoice Due Reminder</h2>
          <p>Invoice <strong>${invoiceNumber}</strong> for <strong>${schoolName}</strong> is due.</p>
          <table style="width: 100%; border-collapse: collapse;">
            <tr><td style="padding: 8px; border: 1px solid #E5E7EB;"><strong>Amount</strong></td><td style="padding: 8px; border: 1px solid #E5E7EB;">₹${amount.toLocaleString('en-IN')}</td></tr>
            <tr><td style="padding: 8px; border: 1px solid #E5E7EB;"><strong>Due Date</strong></td><td style="padding: 8px; border: 1px solid #E5E7EB;">${dueDate}</td></tr>
          </table>
          <hr />
          <p style="color: #6B7280; font-size: 12px;">EduSphere Admin Portal</p>
        </div>
      `,
    });
  }

  async sendSubscriptionExpiringEmail(
    to: string,
    schoolName: string,
    expiryDate: string,
    daysLeft: number,
  ): Promise<void> {
    await this.sendMail({
      to,
      subject: `Subscription Expiring in ${daysLeft} days — ${schoolName}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #EF4444;">🔔 Subscription Expiring Soon</h2>
          <p>The subscription for <strong>${schoolName}</strong> expires on <strong>${expiryDate}</strong> (${daysLeft} days left).</p>
          <p>Please renew the subscription to avoid service interruption.</p>
          <hr />
          <p style="color: #6B7280; font-size: 12px;">EduSphere Admin Portal</p>
        </div>
      `,
    });
  }

  async sendSubscriptionExpiredEmail(
    to: string,
    schoolName: string,
    expiryDate: string,
  ): Promise<void> {
    await this.sendMail({
      to,
      subject: `Subscription Expired — ${schoolName}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #DC2626;">🚨 Subscription Expired</h2>
          <p>The subscription for <strong>${schoolName}</strong> expired on <strong>${expiryDate}</strong>.</p>
          <p>Please renew the subscription immediately. The school's ERP will display an expiration warning until renewed.</p>
          <hr />
          <p style="color: #6B7280; font-size: 12px;">EduSphere Admin Portal</p>
        </div>
      `,
    });
  }
}
