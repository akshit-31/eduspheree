import { Module } from '@nestjs/common';
import { SchoolConfigController } from './school-config.controller';
import { PrismaService } from '../../config/database/prisma.service';
import { SchoolConfigService } from './school-config.service';

@Module({
  controllers: [SchoolConfigController],
  providers: [SchoolConfigService, PrismaService]
})
export class SchoolConfigModule {}
