import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { SchoolsService } from './schools.service';
import { SchoolsController } from './schools.controller';
import { ProvisioningProcessor } from './provisioning.processor';

@Module({
  imports: [
    BullModule.registerQueue({
      name: 'provisioning',
    }),
  ],
  controllers: [SchoolsController],
  providers: [SchoolsService, ProvisioningProcessor],
  exports: [SchoolsService],
})
export class SchoolsModule {}
