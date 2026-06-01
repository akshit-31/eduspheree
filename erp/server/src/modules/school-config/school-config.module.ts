import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { SchoolConfigController } from './school-config.controller';
import { PrismaService } from '../../config/database/prisma.service';
import { SchoolConfigService } from './school-config.service';
import { SubscriptionController } from './subscription.controller';
import { SubscriptionService } from './subscription.service';

@Module({
  imports: [ConfigModule],
  controllers: [SchoolConfigController, SubscriptionController],
  providers: [SchoolConfigService, PrismaService, SubscriptionService]
})
export class SchoolConfigModule {}
