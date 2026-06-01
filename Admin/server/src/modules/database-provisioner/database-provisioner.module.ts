import { Global, Module } from '@nestjs/common';
import { DatabaseProvisionerService } from './database-provisioner.service';

@Global()
@Module({
  providers: [DatabaseProvisionerService],
  exports: [DatabaseProvisionerService],
})
export class DatabaseProvisionerModule {}
