import { Module } from '@nestjs/common';
import { CronService } from './cron.service';
import { MailerModule } from '../mailer/mailer.module';

@Module({
  imports: [MailerModule],
  providers: [CronService],
})
export class CronModule {}
