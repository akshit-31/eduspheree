import { Module } from '@nestjs/common';
import { EnquiriesController } from './enquiries.controller';
import { PrismaService } from '../../config/database/prisma.service';
import { EnquiriesService } from './enquiries.service';

@Module({
  controllers: [EnquiriesController],
  providers: [EnquiriesService, PrismaService]
})
export class EnquiriesModule {}
