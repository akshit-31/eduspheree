import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { SchoolsService } from './schools.service';
import { SchoolsController } from './schools.controller';
import { ProvisioningProcessor } from './provisioning.processor';
import { TenantProxyService } from './tenant-proxy.service';
import { SubscriptionCheckController } from './subscription-check.controller';

@Module({
  imports: [
    BullModule.registerQueue({
      name: 'provisioning',
    }),
  ],
  controllers: [SchoolsController, SubscriptionCheckController],
  providers: [SchoolsService, ProvisioningProcessor, TenantProxyService],
  exports: [SchoolsService, TenantProxyService],
})
export class SchoolsModule {}
