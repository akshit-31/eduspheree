import { Module } from '@nestjs/common';
import { AdminCommunityController } from './admin-community.controller';
import { AdminCommunityService } from './admin-community.service';
import { SchoolsModule } from '../schools/schools.module';

@Module({
  imports: [SchoolsModule], // Need TenantProxyService if we fetch stats from DB or just use HTTP
  controllers: [AdminCommunityController],
  providers: [AdminCommunityService],
})
export class AdminCommunityModule {}
