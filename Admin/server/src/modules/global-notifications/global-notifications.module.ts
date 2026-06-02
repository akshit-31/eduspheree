import { Module } from '@nestjs/common';
import { GlobalNotificationsController } from './global-notifications.controller';
import { GlobalNotificationsService } from './global-notifications.service';
import { SchoolsModule } from '../schools/schools.module';

@Module({
  imports: [SchoolsModule], // Assuming SchoolsModule exports SchoolsService which we might need for endpoints
  controllers: [GlobalNotificationsController],
  providers: [GlobalNotificationsService],
})
export class GlobalNotificationsModule {}
